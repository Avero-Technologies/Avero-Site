---
title: "Container Image Hardening: Distroless, Non-Root, Read-Only and Scanning That Matters"
slug: "container-image-hardening-distroless"
date: "2026-10-20"
category: "DevSecOps"
author: "Avero Engineering"
excerpt: "Most container vulnerabilities live in packages your application never uses, and most container breakouts start with a process that had more privilege than it needed. How to build minimal images, run them as non-root with a read-only filesystem, and scan in a way that produces decisions instead of noise."
tags: ["Containers", "Docker", "Distroless", "Kubernetes", "Vulnerability Management"]
readingTime: "6 min read"
featured: false
---

Run a vulnerability scanner against a typical application image built from a full Debian or Ubuntu base and you will often see a long list of findings. Look closer and most of them are in packages the application never touches: a mail transfer agent, Perl modules, compression libraries pulled in by a build tool. Each one still has to be triaged, explained to an auditor or suppressed.

Image hardening attacks the problem from both ends. Ship less, so there is less to patch and less for an attacker to use. Run what you ship with as little privilege as possible, so that a compromise of the application does not become a compromise of the node. This post covers both, plus a scanning approach that focuses attention where it belongs.

## Step 1: separate build from runtime with multi-stage builds

Compilers, package managers and test tools belong in the build stage. The runtime image should contain the application, its runtime dependencies and nothing else.

A Go service, built in one stage and copied into a distroless base:

```dockerfile
# syntax=docker/dockerfile:1
FROM golang:1.23 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/api"]
```

The same pattern works for interpreted languages, with a little more care. For Python, install dependencies into a virtual environment or a target directory in the build stage, then copy only that directory and your code into a slim or distroless Python runtime. For Node.js, run `npm ci --omit=dev` in the build stage and copy `node_modules` and the built output.

## Step 2: choose a minimal base deliberately

There is no single correct base image. The options form a spectrum:

| Base | Contents | Trade-off |
| --- | --- | --- |
| `scratch` | Nothing | Smallest possible, but no CA certificates, timezone data or user database unless you add them |
| Distroless | Runtime libraries, CA certs, tzdata, a non-root user, no shell or package manager | Very small attack surface; debugging needs ephemeral containers |
| Alpine | musl libc, BusyBox shell, apk | Small and familiar; musl can cause subtle differences for some native dependencies |
| Debian or Ubuntu slim | glibc, a shell, apt | Most compatible; more packages to patch |

Distroless or a similar minimal image is a good default for compiled languages and for most interpreted runtimes. The absence of a shell matters: many post-exploitation techniques assume `/bin/sh`, `curl` or a package manager is available.

The usual objection is debugging. In Kubernetes, ephemeral debug containers solve it without putting tools in the production image:

```bash
kubectl debug -it pod/api-7c9d8f-abcde --image=busybox:1.36 --target=api
```

The `--target` flag shares the process namespace with the application container, so you can inspect its processes, while the application image stays minimal.

## Step 3: run as non-root, with no privilege escalation

A container running as UID 0 is root inside the container. With a kernel vulnerability or a misconfiguration (a mounted host path, an extra capability), that becomes much closer to root on the node. Running as non-root removes an entire class of escalation.

Set the user in the image, and enforce it in the pod spec, because the pod spec is what the cluster actually runs:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  template:
    spec:
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 65532
        runAsGroup: 65532
        fsGroup: 65532
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: api
          image: registry.example.com/api@sha256:<digest>
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            - name: tmp
              mountPath: /tmp
      volumes:
        - name: tmp
          emptyDir:
            sizeLimit: 64Mi
```

Every line here is doing work:

- `runAsNonRoot` makes the kubelet refuse to start the container if the image would run as root.
- `allowPrivilegeEscalation: false` blocks setuid binaries and similar paths from gaining privilege.
- `capabilities.drop: ["ALL"]` removes Linux capabilities the application almost never needs. If it binds to a port below 1024, either change the port or add back only `NET_BIND_SERVICE`.
- `seccompProfile: RuntimeDefault` applies the container runtime's default syscall filter.

These settings line up with the **restricted** profile of the Kubernetes Pod Security Standards, which you can enforce per namespace with the built-in Pod Security Admission controller.

## Step 4: make the root filesystem read-only

A read-only root filesystem stops an attacker from dropping a binary into the container and stops the application from quietly writing state where it should not. Most applications only need a small number of writable paths, usually `/tmp` and maybe a cache directory. Mount those as `emptyDir` volumes with a size limit, as above.

Finding which paths need to be writable is the main work. Run the container with a read-only filesystem in a test environment and watch for errors; language runtimes sometimes write caches (Python bytecode, for example) that you can disable or redirect.

## Step 5: pin by digest and rebuild on a schedule

Tags are mutable. `myapp:1.4.2` today may not be the same image next week. Deploy by digest, and let automation (Renovate, Dependabot or similar) open pull requests when base images change.

Minimal images have fewer packages, but they still receive security updates. Rebuild images on a regular schedule, not only when application code changes, so base image fixes reach production even for quiet services.

## Step 6: scan in a way that produces decisions

Scanning every image and failing the build on any finding is the fastest way to teach developers to ignore the scanner. A better approach:

1. **Scan at build and in the registry.** Build-time scans give quick feedback; continuous registry scans catch new vulnerabilities in images that have not changed.
2. **Gate on fixable, high-impact findings only.** Fail the build for critical and high severity vulnerabilities that have a fix available. Report the rest.
3. **Add exploitability context.** Prioritize vulnerabilities listed in the CISA Known Exploited Vulnerabilities catalog or with a high EPSS score, and those in packages actually loaded at runtime.
4. **Use VEX or a documented ignore file** for findings you have analyzed and judged not applicable, with a reason and an expiry date.

With Trivy, a CI gate along these lines looks like this:

```bash
trivy image \
  --severity CRITICAL,HIGH \
  --ignore-unfixed \
  --ignorefile .trivyignore \
  --exit-code 1 \
  registry.example.com/api:${GIT_SHA}
```

Generate an SBOM for each image at build time as well. When the next widely publicized library vulnerability appears, an SBOM index answers "where are we running this?" in minutes rather than days.

## Trade-offs to be honest about

- **Distroless images make interactive debugging harder.** Ephemeral containers help, but teams need practice before an incident.
- **Read-only filesystems surface hidden writes.** Some third-party software assumes it can write anywhere. Budget time for this.
- **Alpine is not automatically safer.** It is small, but musl differences can cause runtime bugs, and size alone is not the goal. Fewer unnecessary packages is the goal.
- **Scanner results differ.** Different scanners use different vulnerability databases and matching logic. Pick one as the source of truth for gating.

## Common mistakes

- **Setting `USER` in the Dockerfile but not `runAsNonRoot` in the pod.** The image can be swapped; the policy should not depend on it.
- **Copying the whole build context** into the runtime stage, including `.git`, test fixtures and local `.env` files. Use a `.dockerignore`.
- **Baking secrets into layers.** Deleting a file in a later layer does not remove it from the image history. Use BuildKit secret mounts.
- **Pinning base images by tag only,** which makes builds non-reproducible.
- **Gating on unfixable findings,** which blocks releases without improving security.

## Where to start

- [ ] Convert your three most exposed services to multi-stage builds on a minimal base.
- [ ] Enforce `runAsNonRoot`, `allowPrivilegeEscalation: false` and dropped capabilities via Pod Security Admission in `restricted` mode, starting with `warn` and `audit`.
- [ ] Turn on `readOnlyRootFilesystem` with explicit `emptyDir` mounts.
- [ ] Deploy by digest and automate base image update pull requests.
- [ ] Gate CI on fixable critical and high findings only, with a reviewed ignore file.
- [ ] Generate and store an SBOM for every image.

If you want help hardening your container images and runtime settings across a fleet of services, Avero can help.
