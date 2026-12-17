---
title: "Secrets Management Maturity: From .env Files to Dynamic Secrets"
slug: "secrets-management-beyond-env-files"
date: "2026-07-07"
category: "Cloud Security"
author: "Avero Engineering"
excerpt: "A practical maturity model for secrets, from plaintext .env files to short-lived, identity-based credentials, with the concrete moves that get you from one level to the next."
tags: ["Secrets Management", "Vault", "AWS", "Workload Identity", "Cloud Security"]
readingTime: "7 min read"
featured: false
---

Every team has a secrets story, and it usually starts with a `.env` file. It is fast, it works on a laptop, and it quietly becomes the production pattern. A year later the same database password lives in a CI variable, a Kubernetes secret, two developers' shell histories, a Slack message, and a Git commit that was "deleted" but not purged.

The problem is not that `.env` files are evil. The problem is that a static, long-lived, widely copied secret has an unbounded blast radius and no clear owner. Good secrets management is mostly about shrinking three things: **how many places a secret lives, how long it is valid, and how many identities can read it.**

This post lays out a five-level maturity model and the concrete moves between levels.

## Level 0: Secrets in code and plaintext files

Signs you are here:

- Credentials committed to repositories, sometimes in history only.
- `.env` files passed around by chat or email.
- The same credential used by every environment and every developer.

The first move is not a tool purchase. It is **stopping the bleeding**:

```bash
# Scan the full history of a repo for secrets
gitleaks detect --source . --log-opts="--all" --report-path gitleaks.json

# Or with trufflehog, verifying which findings are live
trufflehog git file://. --only-verified
```

For every finding, assume it is compromised. Rotate first, then clean history if you must. Rewriting history with `git filter-repo` does not help if the secret was already cloned, forked, or cached by a CI system.

Then prevent recurrence with a pre-commit hook and a server-side scan:

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.18.4
    hooks:
      - id: gitleaks
```

Pre-commit hooks can be skipped, so always pair them with scanning in CI or your Git host's push protection.

## Level 1: Centralized storage

At this level, secrets live in one managed store (AWS Secrets Manager, Azure Key Vault, Google Secret Manager, or HashiCorp Vault) and applications read them at startup.

This is a big improvement: there is one source of truth, access is logged, and rotation is at least possible. But teams often stop here with two hidden problems.

1. **The bootstrap problem.** Something has to authenticate to the secret store. If that something is an access key in an environment variable, you have moved the `.env` problem one step to the left.
2. **Coarse access.** A single IAM policy that allows `secretsmanager:GetSecretValue` on `*` means every workload can read every secret.

Fix the second problem with resource-scoped policies and naming conventions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:prod/payments-api/*"
    }
  ]
}
```

A path convention like `<env>/<service>/<name>` makes it easy to scope policies, write alerts, and spot secrets nobody owns.

## Level 2: Identity-based access, no bootstrap secrets

The goal of Level 2 is simple to state: **no workload holds a long-lived credential just to fetch other credentials.** Instead, the platform vouches for the workload's identity.

Concrete options:

- **AWS:** IAM roles for EC2 instance profiles, ECS task roles, Lambda execution roles, and for Kubernetes either IRSA (IAM Roles for Service Accounts) or EKS Pod Identity.
- **Google Cloud:** service accounts attached to compute, and Workload Identity Federation for GKE.
- **Azure:** managed identities, and Microsoft Entra Workload ID for AKS.
- **Vault:** auth methods that verify platform identity, such as the Kubernetes, AWS IAM, or JWT/OIDC auth methods.
- **CI/CD:** OIDC federation from GitHub Actions, GitLab CI, and others to your cloud, replacing stored cloud keys.

A GitHub Actions job assuming an AWS role via OIDC, with no stored access keys:

```yaml
permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111122223333:role/gha-deploy-prod
          aws-region: eu-west-1
```

The trust policy on that role is where the real security lives. Pin it to the repository and the branch or environment, never just the organization:

```json
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:acme/payments:environment:production"
    }
  }
}
```

A trust policy that only checks the audience, or uses a wildcard like `repo:acme/*`, lets any repository in the organization (or worse) assume the role.

## Level 3: Automated rotation

Once identity is solved, the remaining static secrets are usually third-party API keys and database credentials. Level 3 means these rotate on a schedule without a human.

- AWS Secrets Manager supports managed rotation for supported databases such as RDS and Lambda-based rotation for everything else.
- For third-party keys, rotation often requires calling the vendor's API. If the vendor has no API for issuing keys, document that as an accepted risk with a manual rotation interval.

Two rules make rotation safe:

1. **Support two valid credentials at once.** Use the alternating-users strategy for databases, or have the vendor allow overlapping keys, so in-flight requests do not fail during the swap.
2. **Never cache secrets forever.** Applications should re-read secrets periodically or on authentication failure. Rotation that requires a redeploy will eventually be skipped.

Test rotation like you test backups: trigger it in staging on a schedule and alert if it fails.

## Level 4: Dynamic, short-lived secrets

At the top of the model, many secrets do not exist until a workload asks for one, and they expire on their own.

Vault's database secrets engine is the classic example. The application authenticates with its platform identity and receives a unique database user with a short lease:

```bash
# One-time setup by the platform team
vault secrets enable database

vault write database/config/payments-db \
  plugin_name=postgresql-database-plugin \
  connection_url="postgresql://{{username}}:{{password}}@db.internal:5432/payments" \
  allowed_roles="payments-api" \
  username="vault-admin" password="..."

vault write database/roles/payments-api \
  db_name=payments-db \
  creation_statements="CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}'; \
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO \"{{name}}\";" \
  default_ttl=1h max_ttl=24h

# Rotate the bootstrap admin password so no human knows it
vault write -force database/rotate-root/payments-db
```

The workload then reads `database/creds/payments-api` and gets credentials that are unique to it and expire within the hour. Cloud-native equivalents exist too: IAM database authentication for RDS and Cloud SQL issues short-lived tokens tied to cloud identity, with no stored password at all.

The benefits are real: a leaked credential is useful for minutes, every credential maps to exactly one workload instance in the audit log, and revocation is a single API call. The trade-offs are also real:

- The secret broker becomes a critical dependency. Vault needs a highly available deployment, monitoring, and a tested unseal and recovery process.
- Applications must handle lease renewal and credential refresh. Sidecars and agents (Vault Agent, the Secrets Store CSI Driver, External Secrets Operator) help, but each adds moving parts.
- Some legacy applications cannot reload credentials without a restart.

Not every secret needs Level 4. Aim for it on your highest-value data stores and accept Level 3 elsewhere.

## Kubernetes-specific notes

Kubernetes `Secret` objects are base64-encoded, not encrypted. To make them reasonable:

- Enable encryption at rest for secrets in etcd, ideally with a KMS provider. Managed services offer this as an option, sometimes not on by default.
- Restrict `get`, `list`, and `watch` on secrets through RBAC; `list` returns full contents.
- Prefer syncing from an external store with External Secrets Operator or mounting with the Secrets Store CSI Driver, so the source of truth stays outside the cluster.
- Never commit raw Secret manifests. If you need secrets in Git for GitOps, use encryption such as Sealed Secrets or SOPS with a cloud KMS key.

## Common mistakes

- **Logging secrets.** Debug logs that print the full config or request headers are a top source of leaks. Add redaction in your logging library and scan log pipelines.
- **Secrets in container images.** Build arguments and copied files persist in image layers. Use build-time secret mounts (`RUN --mount=type=secret` in BuildKit) instead.
- **One credential, many consumers.** Shared credentials make rotation risky and audit logs useless. Issue one per service.
- **No inventory.** You cannot rotate what you cannot find. Keep a register of every secret, its owner, its consumers, and its rotation method.
- **Ignoring break-glass.** Define how humans get emergency access, how that access is logged, and how the credentials are rotated afterward.

## Where to start

- [ ] Run a full-history secret scan on every repository and rotate everything it finds.
- [ ] Turn on push protection or a CI secret scan, plus pre-commit hooks for developers.
- [ ] Move all secrets into one managed store with a `<env>/<service>/<name>` convention.
- [ ] Replace stored cloud keys in CI with OIDC federation, with trust policies pinned to repo and environment.
- [ ] Give each workload its own identity and scope secret access to its own path.
- [ ] Enable automated rotation for database credentials and test it on a schedule.
- [ ] Pilot dynamic credentials for your most sensitive data store.

If you would like help mapping where your secrets live today and planning the path to short-lived credentials, Avero can help.
