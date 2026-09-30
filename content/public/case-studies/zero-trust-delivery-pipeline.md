---
slug: "zero-trust-delivery-pipeline"
title: "Zero-trust delivery pipeline"
summary: "Signed artifacts, policy gates, and environment promotion that treats every stage as untrusted until proven."
problem: "Teams could deploy quickly, but promotion paths trusted developer machines and shared credentials."
context: "Anonymized product organization consolidating CI/CD across multiple cloud accounts."
architecture: "OIDC to cloud, short-lived credentials, signed container images, admission policies, and staged promotion with evidence packs."
technology:
  - "GitHub Actions"
  - "OIDC"
  - "Sigstore"
  - "Kubernetes"
  - "Terraform"
engineeringChallenge: "Keeping developer velocity while removing standing cloud credentials and unverified images."
securityConsiderations: "Least privilege roles, secret scanning, SBOM attachment, and break-glass procedures."
implementation: "Pilot on two services, then organization-wide golden-path templates with mandatory policy checks."
results: "Standing cloud keys removed from CI and promotion became auditable for enterprise customer reviews."
lessonsLearned: "Zero trust in delivery is mostly identity and evidence, not another scanner brand."
clientDisplayName: null
capabilities: ["security", "platform", "cloud"]
visibility: "public"
placeholder: false
seo:
  title: "Zero-trust delivery pipeline"
  description: "Avero case study: signed artifacts and identity-based CI/CD promotion."
---

## Where things stood

The organization deployed often and was proud of it. Look a little closer, though, and the pipeline trusted far more than it should. CI jobs held long-lived cloud keys with broad permissions, stored as repository secrets and copied between projects. Images were built in CI, but nothing stopped someone from pushing an image built on a laptop to the same registry. Production clusters would run whatever they were given.

None of this had caused an incident. That was the problem: the risk was invisible until a large customer's security review asked a simple question. How do you know the code running in production is the code that was reviewed? The honest answer was that the organization mostly assumed it.

The brief was to close that gap without slowing delivery, because speed was part of what customers were buying.

## How we approached it

We mapped the path from a merged pull request to a running container and wrote down, at each step, what was trusted and why. Every place where the answer was "a stored credential" or "we assume" became a finding.

Then we set a principle: every promotion stage has to prove itself using identity and evidence, not location or possession of a secret. A build proves where it ran and what it built. A deploy proves it was allowed. A cluster verifies before it runs anything.

We chose to strengthen the existing CI system rather than replace it. Changing tools would have been a year of migration for no security gain; the gaps were in configuration and missing verification, not the tool.

## Architecture decisions

### No stored cloud credentials in CI

Pipelines authenticate to the cloud through OIDC federation. Each workflow gets a short-lived token scoped to a role that trusts only that repository, branch, and environment. The long-lived keys were deleted, not just rotated.

```yaml
permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/deploy-payments-prod
          aws-region: eu-west-1
```

### Sign everything, verify at the door

Images are signed at build time with keyless signing tied to the CI workload identity, and each image carries an SBOM and build provenance. Admission control in every production cluster verifies the signature and that the signer is the expected pipeline identity. An unsigned image, or one signed by anything else, does not run.

### Promotion by digest, not by tag

Environments promote a specific image digest that has already passed earlier stages. Tags are for humans; digests are what gets deployed. This removes a whole class of "the tag moved" surprises.

### Evidence as a by-product

Each promotion records what was deployed, from which commit, who approved it, and which checks passed. The record is produced by the pipeline itself, so compliance evidence exists without anyone assembling it by hand.

### A break-glass path that is loud

There is a documented emergency path to deploy outside the normal flow. Using it requires a named approver, it is time-limited, and it pages the security on-call and appears in the weekly review. An emergency path that nobody notices becomes the normal path.

## Delivery

1. Mapped trust across the existing pipeline and agreed the target principles with engineering and security leads.
2. Piloted OIDC federation and image signing on two services, with admission control in audit mode so nothing broke.
3. Moved admission control to enforce mode for the pilot namespaces once audit logs showed no unexpected failures.
4. Published golden-path pipeline templates with signing, SBOMs, and provenance built in, and migrated services onto them.
5. Removed the remaining long-lived CI credentials and turned on enforcement cluster-wide.

We deliberately did not add more scanners in this phase. The organization already had scanning; what it lacked was identity and verification.

## What changed

Standing cloud keys disappeared from CI entirely, consistent with the reported result. Production clusters now run only images that were built by the organization's pipeline and signed by its identity. Promotion became auditable end to end, which turned a difficult customer security review into a straightforward one.

Developer experience barely changed, which was the point. Teams using the templates got the new controls without doing anything differently.

The organization now tracks admission denials by reason, break-glass usage, the share of services on the golden-path templates, and the age of any remaining exceptions.

## What we would do differently

- Run admission control in audit mode earlier and for longer. The audit logs were the best source of truth about what was actually running.
- Inventory third-party and vendor images before enforcing. A few operational tools pulled unsigned images from public registries and needed a mirroring path.
- Make provenance visible to developers, not only auditors. Once engineers could see the chain for their own deploys, they started asking good questions about it.

> Zero trust in delivery is mostly identity and evidence. Another scanner rarely closes the gap.
