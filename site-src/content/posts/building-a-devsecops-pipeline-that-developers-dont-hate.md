---
title: "Building a DevSecOps Pipeline Developers Don't Hate"
slug: "building-a-devsecops-pipeline-that-developers-dont-hate"
date: "2026-08-04"
category: "DevSecOps"
author: "Avero Engineering"
excerpt: "Security gates fail when they are slow, noisy, and blocking for the wrong reasons. A blueprint for SAST, SCA, IaC and secret scanning, signing, and policy-as-code, with clear rules for when a build should actually fail."
tags: ["DevSecOps", "CI/CD", "SAST", "Policy as Code", "Supply Chain"]
readingTime: "6 min read"
featured: true
---

There is a predictable life cycle for security tooling in CI. Someone adds five scanners in a week. Builds go from six minutes to twenty. Every pull request shows forty findings, most of them in test fixtures or transitive dependencies nobody calls. Within a month, developers have learned to click "re-run" or add `|| true`, and the security team has learned that nobody reads the reports.

The scanners were not the problem. The design was. A pipeline that developers trust has three properties: it is **fast**, it is **precise**, and it **fails only for reasons the developer can act on right now**. Everything below serves those three goals.

## The principle: shift left, but gate right

"Shift left" is often read as "block as early as possible". That is backwards for most checks. Early in the workflow you want **fast feedback**; the hard gate belongs at the point where the risk becomes real, usually merge to the main branch or promotion to production.

A useful mental model is three tiers:

| Tier | Where | Goal | Blocking? |
|---|---|---|---|
| Inform | IDE, pre-commit, PR comments | Teach and catch early | Rarely |
| Gate | Merge to main | Stop new, high-confidence, high-severity issues | Yes, narrowly |
| Enforce | Deploy / admission | Guarantee policy for what runs | Yes, strictly |

Most of the developer pain comes from putting Gate-tier rules into the Inform tier, or Inform-tier noise into the Gate tier.

## The stages

### 1. Secret scanning: block, always

This is the one check that should block everywhere, including pre-commit, because a leaked secret cannot be un-leaked by fixing it later.

- Pre-commit: `gitleaks` or `detect-secrets` for instant feedback.
- Server-side: your Git host's push protection, or a CI job on every push.
- Tune with an allow-list file in the repo, reviewed like code, so false positives are fixed once.

### 2. SAST: diff-aware, high-confidence rules only

Static analysis is where noise lives. Make it useful by:

- **Scanning only changed code** on pull requests. Full scans run nightly and feed a backlog, not a gate.
- **Starting with a small, curated rule set**: injection, unsafe deserialization, hard-coded credentials, disabled TLS verification. Add rules only when you have confidence in their precision on your codebase.
- **Posting findings as inline PR comments**, not as a link to a dashboard.

Semgrep, CodeQL, and similar tools all support baseline or diff-aware modes. With Semgrep in CI, for example, a baseline reference reports only findings introduced relative to that commit:

```bash
semgrep scan --config p/ci --baseline-commit "$(git merge-base origin/main HEAD)" --error
```

### 3. SCA: fail on reachable, fixable, serious

Dependency scanners produce the largest volume of findings, and most of them are not actionable in the pull request that surfaced them. A sane gate fails only when **all** of these are true:

- Severity is high or critical.
- A fixed version exists.
- The vulnerable package was **introduced or changed in this PR**.

Everything else goes to a tracked backlog with an SLA. Where your tooling supports reachability analysis or exploit-likelihood signals such as CISA's Known Exploited Vulnerabilities catalog or EPSS scores, use them to prioritize, not to replace judgment.

Pair scanning with automated update PRs (Dependabot or Renovate) grouped by ecosystem, so the fix path is a merge button rather than a ticket.

### 4. IaC scanning: catch misconfigurations before plan

Tools such as Checkov, Trivy (its config scanning), and KICS check Terraform, Kubernetes manifests, Helm charts, and Dockerfiles for misconfigurations like public buckets, open security groups, and privileged containers.

Run them on the rendered output, not just source. Scanning `terraform plan` JSON or `helm template` output catches issues that only appear after variables and modules are resolved:

```bash
terraform plan -out tfplan && terraform show -json tfplan > tfplan.json
checkov -f tfplan.json --framework terraform_plan --compact --quiet
```

### 5. Container image scanning

Scan the image you will actually ship, after build, and keep the results with the image:

```bash
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \
  registry.example.com/payments-api:${GIT_SHA}
```

`--ignore-unfixed` is a deliberate choice: failing a build for a vulnerability with no available fix gives the developer nothing to do. Track those separately. Choosing minimal base images (distroless, slim, or Chainguard-style images) shrinks the finding count more than any amount of triage.

### 6. SBOM, signing, and provenance

Generate an SBOM for each image, sign the image, and attach provenance describing how it was built:

```bash
syft registry.example.com/payments-api:${GIT_SHA} -o spdx-json > sbom.spdx.json

# Keyless signing with Sigstore, using the CI system's OIDC identity
cosign sign --yes registry.example.com/payments-api@${DIGEST}
cosign attest --yes --type spdxjson --predicate sbom.spdx.json \
  registry.example.com/payments-api@${DIGEST}
```

Always sign by **digest**, not tag. Tags are mutable. These steps should not fail builds under normal conditions; they produce evidence that the Enforce tier verifies later.

### 7. Policy-as-code at deploy and admission

This is the strict gate. At admission time, a cluster can verify that every image is signed by your CI identity, comes from an approved registry, and meets baseline security settings. A Kyverno policy verifying keyless signatures:

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-image-signatures
spec:
  validationFailureAction: Enforce
  webhookTimeoutSeconds: 30
  rules:
    - name: require-ci-signature
      match:
        any:
          - resources:
              kinds: ["Pod"]
      verifyImages:
        - imageReferences: ["registry.example.com/*"]
          attestors:
            - entries:
                - keyless:
                    subject: "https://github.com/acme/payments/.github/workflows/release.yml@refs/heads/main"
                    issuer: "https://token.actions.githubusercontent.com"
```

The same idea applies to infrastructure: run OPA/Conftest or your platform's policy engine against Terraform plans before apply, so "no public S3 buckets" is enforced by code rather than review comments.

## Where to fail builds: a decision table

Write this down and publish it. Ambiguity about what blocks is the root of most friction.

| Check | PR (inform) | Merge gate | Deploy / admission |
|---|---|---|---|
| Secrets detected | Block | Block | n/a |
| SAST, new high-confidence high/critical | Comment | Block | n/a |
| SAST, everything else | Comment | Backlog | n/a |
| SCA, new high/critical with fix | Comment | Block | n/a |
| SCA, existing or unfixed | Backlog | Backlog | Track SLA |
| IaC, high/critical misconfiguration | Comment | Block | Policy enforce |
| Image high/critical with fix | Comment | Block | Optional |
| Unsigned image / unknown registry | n/a | n/a | Block |

## Making exceptions a first-class feature

Every gate needs an escape hatch, or people will build their own. Make the official one better than the unofficial one:

- Suppressions live in the repository (for example `.semgrepignore`, `.trivyignore`, Checkov skip comments) and require a reason and an expiry date.
- Changes to suppression files require review from a security code owner via `CODEOWNERS`.
- Expired suppressions fail the build, which forces a revisit rather than a permanent waiver.

```text
# .trivyignore
# CVE-XXXX-YYYY: not reachable, base image update tracked in SEC-142, expires 2026-10-01
CVE-XXXX-YYYY
```

## Keeping it fast

- **Run in parallel.** Secret scanning, SAST, SCA, and IaC scanning have no dependency on each other.
- **Cache vulnerability databases** and scanner rule packs between runs.
- **Scan diffs on PRs, everything nightly.** Full-repository scans belong on a schedule.
- **Set a budget.** Agree on a target for how many minutes security stages may add to a PR, measure it, and treat regressions as bugs.

## Common mistakes

- **Turning on every rule on day one.** Start narrow and earn trust. You can always add rules; you cannot easily win back credibility.
- **Gating on findings in code the PR did not touch.** It punishes the wrong person and teaches people to ignore the gate.
- **Reports nobody owns.** Each backlog item needs a team owner and an SLA, or the backlog only grows.
- **Signing without verifying.** Signatures that nothing checks at deploy time add build minutes but no security.
- **Security-only dashboards.** Put results where developers already work: the PR, the IDE, the chat channel for their service.

## Where to start

- [ ] Publish a one-page "what blocks and why" table for your organization.
- [ ] Turn on secret scanning with push protection everywhere, today.
- [ ] Add diff-aware SAST with a small, high-confidence rule set as PR comments.
- [ ] Gate merges only on new, fixable, high or critical SCA and image findings.
- [ ] Scan rendered IaC (plan JSON, templated manifests), not just source.
- [ ] Sign images by digest with keyless signing and generate SBOMs.
- [ ] Enforce signature verification at admission in one cluster, then expand.
- [ ] Create an expiring, reviewed suppression process.
- [ ] Measure the time security stages add to PRs and keep it within budget.

If you want help designing or tuning a pipeline your developers will actually keep turned on, Avero can help.
