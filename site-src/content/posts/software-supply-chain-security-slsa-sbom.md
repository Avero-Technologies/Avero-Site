---
title: "Software Supply Chain Security in Practice: SBOMs, Provenance, SLSA, and Sigstore"
slug: "software-supply-chain-security-slsa-sbom"
date: "2026-10-13"
category: "DevSecOps"
author: "Avero Engineering"
excerpt: "SBOMs tell you what is in an artifact. Provenance tells you how it was built. Signatures tell you who vouches for it. How the pieces fit together, what the SLSA v1.0 build levels really require, and how to adopt them step by step."
tags: ["Supply Chain Security", "SLSA", "SBOM", "Sigstore", "Cosign"]
readingTime: "6 min read"
featured: false
---

Most security controls protect the software you run. Supply chain security protects the path the software took to get there: the source, the dependencies, the build system, and the registry. Attacks on that path are attractive because a single compromise is inherited by every downstream consumer.

The vocabulary in this area can feel like alphabet soup: SBOM, SLSA, in-toto, Sigstore, VEX. Underneath, there are only three questions you are trying to answer about any artifact you deploy:

1. **What is in it?** That is the job of an SBOM.
2. **How, where, and from what was it built?** That is provenance, and SLSA describes how trustworthy that provenance is.
3. **Who vouches for it, and has it changed since?** That is signing and verification.

This post covers each one, then how to wire them into a pipeline and enforce them at deploy time.

## SBOMs: an inventory, not a verdict

A Software Bill of Materials lists the components inside an artifact: packages, versions, licenses, and identifiers such as Package URLs (purl). The two widely used formats are **SPDX** (a Linux Foundation project, also published as ISO/IEC 5962:2021) and **CycloneDX** (an OWASP project).

Generating one for a container image takes one command:

```bash
syft registry.example.com/payments-api@sha256:3f1c... -o cyclonedx-json > sbom.cdx.json
```

An SBOM on its own does not make you secure. Its value comes from what you do with it:

- **Answering "are we affected?" quickly.** When a new vulnerability is announced in a library, you query SBOMs instead of grepping repositories.
- **Continuous vulnerability matching.** Feed SBOMs to a scanner such as Grype, or to an SBOM management platform such as OWASP Dependency-Track, so new advisories are matched against artifacts already in production.
- **License compliance.** Flag components with licenses your legal team has not approved.

```bash
grype sbom:./sbom.cdx.json --fail-on high
```

### Practical SBOM advice

- Generate SBOMs **from the built artifact** (the image or binary), not only from the source manifest. Build steps can add packages that never appear in `package.json` or `go.mod`.
- Store the SBOM **with the artifact**, as a signed attestation in the registry, so it cannot drift from what it describes.
- Pair SBOMs with **VEX** (Vulnerability Exploitability eXchange) statements when you have determined a listed vulnerability does not affect your product. This reduces noise for downstream consumers without hiding the component.

## Provenance and SLSA

Provenance is a signed statement describing how an artifact was produced: which source repository and commit, which build platform, which build definition, and which inputs. The in-toto attestation format is the common way to express it, and SLSA defines a specific provenance predicate.

**SLSA** (Supply-chain Levels for Software Artifacts, pronounced "salsa") is an OpenSSF framework. Version 1.0 defines a **Build track** with levels that describe increasing confidence in provenance. In summary:

- **Build L0:** no guarantees. No provenance.
- **Build L1: provenance exists.** The build process produces provenance describing how the artifact was built. It may be unsigned and could be forged, but it documents the process and helps catch mistakes.
- **Build L2: hosted build platform, signed provenance.** Builds run on a hosted platform that generates and signs the provenance itself, so consumers can detect tampering after the build.
- **Build L3: hardened builds.** The build platform prevents runs from influencing one another and keeps the signing material inaccessible to user-defined build steps, so even a compromised build script cannot forge provenance.

Two things are worth stressing. First, SLSA levels apply to the **build** and its provenance; they do not, on their own, say anything about whether your source code is reviewed or your dependencies are trustworthy. Second, you reach a level partly by **choosing a build platform** that supports it, not by writing more pipeline code.

### Generating provenance in GitHub Actions

GitHub provides native artifact attestations that produce signed SLSA provenance using Sigstore:

```yaml
permissions:
  id-token: write
  contents: read
  attestations: write
  packages: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build and push
        id: push
        uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/acme/payments-api:${{ github.sha }}
      - name: Attest build provenance
        uses: actions/attest-build-provenance@v2
        with:
          subject-name: ghcr.io/acme/payments-api
          subject-digest: ${{ steps.push.outputs.digest }}
          push-to-registry: true
```

The OpenSSF `slsa-github-generator` project offers reusable workflows designed to isolate provenance generation from the user's build steps, which is the property SLSA Build L3 is concerned with. Check each tool's own documentation for the level it claims and the conditions under which the claim holds.

Consumers can then verify:

```bash
gh attestation verify oci://ghcr.io/acme/payments-api@sha256:3f1c... --owner acme
```

## Signing with Sigstore and cosign

Traditional signing means generating a key pair, protecting the private key for years, and distributing the public key. Most teams do the first step and quietly fail the other two.

**Sigstore** offers a different model called keyless signing:

- **Fulcio**, a certificate authority, issues a short-lived signing certificate bound to an OIDC identity, such as a CI workflow or a user's email.
- **Rekor**, a transparency log, records the signature so anyone can later verify it was made while the certificate was valid.
- **cosign** is the client that signs and verifies container images and other artifacts.

In CI, keyless signing needs no secrets at all:

```bash
cosign sign --yes ghcr.io/acme/payments-api@sha256:3f1c...
```

Verification is where the real security decision lives. You must pin **who** is allowed to have signed, not just that a signature exists:

```bash
cosign verify ghcr.io/acme/payments-api@sha256:3f1c... \
  --certificate-identity "https://github.com/acme/payments-api/.github/workflows/release.yml@refs/heads/main" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com"
```

Anyone can obtain a valid Sigstore signature for their own identity. A verifier that does not check identity and issuer accepts an attacker's signature too.

Key-based signing with cosign, backed by a cloud KMS key, remains a valid choice for air-gapped environments or when you cannot depend on the public Sigstore infrastructure. Organizations can also run a private Sigstore deployment.

### Attaching SBOMs as attestations

```bash
cosign attest --yes --type cyclonedx --predicate sbom.cdx.json \
  ghcr.io/acme/payments-api@sha256:3f1c...

cosign verify-attestation --type cyclonedx \
  --certificate-identity-regexp "^https://github.com/acme/" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com" \
  ghcr.io/acme/payments-api@sha256:3f1c...
```

## Enforcing at deploy time

Generation without verification is theater. The control point is the cluster or deploy system:

- **Kubernetes admission:** Kyverno `verifyImages` rules or the Sigstore policy-controller can require that every image from your registry carries a valid signature from your CI identity, and optionally a provenance attestation with specific fields such as source repository.
- **Deploy pipelines:** run `cosign verify` or `gh attestation verify` as a required step before promotion.
- **Registry policy:** restrict which registries images may come from, and use digests in manifests rather than mutable tags.

Roll out enforcement in audit mode first, review what would have been blocked, then switch to enforce one namespace at a time.

## Do not forget the inputs

Your build is only as trustworthy as what goes into it.

- **Pin dependencies** with lock files and verify hashes where the ecosystem supports it (for example `npm ci`, `pip install --require-hashes`, Go's `go.sum`).
- **Pin CI actions and base images by digest or commit SHA**, not by mutable tag. A compromised tag upstream becomes your compromise.
- **Proxy and cache dependencies** through an internal registry, which gives you a choke point for policy and protects against upstream deletions.
- **Protect the source.** Branch protection, required reviews, and signed commits where practical. SLSA's build levels do not cover source integrity, so you need these controls separately.
- **Score your dependencies.** OpenSSF Scorecard gives a quick read on a project's security practices before you adopt it.

## Common mistakes

- Signing tags instead of digests.
- Verifying that a signature exists without pinning signer identity and issuer.
- Generating SBOMs from source only, missing packages added during the build.
- Storing SBOMs in a separate system where they drift from the artifacts they describe.
- Claiming a SLSA level for the whole organization when only one pipeline meets it.
- Treating supply chain tooling as a replacement for dependency hygiene and code review.

## Where to start

- [ ] Generate an SBOM for every production image from the built artifact and store it as an attestation.
- [ ] Feed SBOMs into continuous vulnerability matching, not just build-time scanning.
- [ ] Sign every release image by digest with keyless cosign from CI.
- [ ] Produce signed build provenance on a hosted build platform (SLSA Build L2), then evaluate L3 options.
- [ ] Verify signatures, signer identity, and issuer at admission, starting in audit mode.
- [ ] Pin CI actions and base images by SHA or digest.
- [ ] Route dependencies through an internal proxy registry.

If you would like help designing a supply chain program that fits your build platform and release process, Avero can help.
