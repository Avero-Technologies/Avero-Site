---
title: "Terraform at Scale: Module Design, State Isolation, Drift, and Policy Checks"
slug: "terraform-at-scale-module-and-state-strategy"
date: "2026-12-08"
category: "DevOps"
author: "Avero Engineering"
excerpt: "Terraform that works for one team often collapses at ten. A practical strategy for module boundaries, state layout, drift detection, and policy-as-code that keeps plans small, safe, and reviewable."
tags: ["Terraform", "Infrastructure as Code", "Policy as Code", "Platform Engineering"]
readingTime: "7 min read"
featured: false
---

Terraform scales beautifully until it does not. The early signs are familiar: a `terraform plan` that takes eight minutes and touches 1,200 resources, a state lock that blocks three teams at once, a module with forty input variables and a `count` on every resource, and a reviewer approving a plan they did not fully read because it was 3,000 lines long.

None of these are Terraform's fault. They are the result of decisions about **boundaries**: how code is split into modules, how state is split into stacks, and where policy is enforced. Get the boundaries right and Terraform stays boring at hundreds of engineers. Get them wrong and every change feels risky.

## Principle: optimize for blast radius and ownership

Every structural decision should answer two questions:

1. **If this apply goes wrong, what breaks?** Smaller state means a smaller blast radius.
2. **Who owns this?** A state file should have one owning team. Shared ownership of state is where lock contention and surprise diffs come from.

Speed, reuse, and elegance matter, but they come after those two.

## Module design

### Three kinds of modules

It helps to name the layers explicitly:

- **Resource modules** wrap a single concern with secure defaults: an S3 bucket with encryption, versioning, and public access blocked; a security group with no `0.0.0.0/0` ingress by default.
- **Service or pattern modules** compose resource modules into something a team actually wants: "a containerized service with a load balancer, DNS record, and alarms".
- **Root modules (stacks)** are what you actually `apply`. They wire pattern modules together for one environment and one owner, and hold provider and backend configuration.

Most teams should consume pattern modules and rarely touch resource modules directly. The platform team owns both and publishes them.

### Keep interfaces small and opinionated

A module's value is in the decisions it makes for you. A module that exposes every argument of the underlying resource is just a slower way of writing the resource.

```hcl
variable "name" {
  type        = string
  description = "Bucket name suffix; the module adds the environment prefix."
}

variable "data_classification" {
  type        = string
  description = "One of: public, internal, confidential."
  validation {
    condition     = contains(["public", "internal", "confidential"], var.data_classification)
    error_message = "data_classification must be public, internal, or confidential."
  }
}

variable "retention_days" {
  type    = number
  default = 365
}
```

Inside the module, `data_classification` drives encryption keys, logging, and lifecycle rules. The consumer states intent; the module encodes policy.

### Version and pin

Publish modules to a registry or tag them in Git, and pin consumers to versions:

```hcl
module "orders_bucket" {
  source  = "app.terraform.io/acme/secure-bucket/aws"
  version = "~> 3.2"

  name                = "orders"
  data_classification = "confidential"
}
```

Follow semantic versioning: breaking changes to inputs, outputs, or resource addresses are major versions. Use `moved` blocks inside the module when you refactor resource addresses, so consumers upgrade without destroying and recreating resources:

```hcl
moved {
  from = aws_s3_bucket.this[0]
  to   = aws_s3_bucket.this
}
```

### Test modules like code

- `terraform validate` and `tflint` on every change.
- `terraform test` (native since Terraform 1.6) for assertions against plans or real applies in a sandbox account.
- Example root modules in the repository that are applied and destroyed in CI.

## State strategy

### Split state by environment, then by component

A reasonable default layout:

```text
live/
  prod/
    network/        # VPC, subnets, transit gateway attachments
    platform/       # EKS cluster, shared observability
    payments/       # payments team services
    orders/         # orders team services
  staging/
    network/
    platform/
    payments/
    orders/
```

Each directory is a separate root module with its own state. Guidelines for drawing boundaries:

- **Separate by rate of change.** Networking changes rarely; application infrastructure changes daily. Keep them apart so routine applies never risk the network.
- **Separate by owner.** One team per state.
- **Separate by environment.** Never put prod and non-prod resources in one state.
- **Keep it small enough to read.** If a typical plan does not fit comfortably in a review, the state is probably too big.

Terraform workspaces (CLI workspaces) can separate environments that are truly identical, but directory-per-environment is usually clearer because differences between environments are visible in code rather than hidden in variable files.

### Backend configuration

On AWS, the S3 backend is the common choice. Newer Terraform versions support S3-native state locking, which removes the need for a DynamoDB lock table:

```hcl
terraform {
  backend "s3" {
    bucket       = "acme-tfstate-prod"
    key          = "payments/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

Protect state as a sensitive asset. It often contains secrets in plain text, such as generated passwords and some resource attributes:

- Enable bucket versioning so you can recover from corruption.
- Encrypt with a KMS key and restrict who can decrypt.
- Grant write access to state only to the CI role for that stack, not to humans by default.
- Use separate state buckets, or at least separate prefixes with separate IAM, per environment.

### Sharing data between stacks

Avoid tight coupling via `terraform_remote_state`, which grants the consumer read access to the producer's entire state, including any secrets. Prefer publishing specific values to a parameter store or using data sources:

```hcl
# Producer (network stack)
resource "aws_ssm_parameter" "private_subnets" {
  name  = "/prod/network/private_subnet_ids"
  type  = "StringList"
  value = join(",", aws_subnet.private[*].id)
}

# Consumer (payments stack)
data "aws_ssm_parameter" "private_subnets" {
  name = "/prod/network/private_subnet_ids"
}
```

This creates an explicit, narrow contract between teams.

## Running Terraform: pipelines, not laptops

At scale, applies should run in one place with one identity per stack:

- **Plan on pull request**, post the plan summary as a comment, and require review.
- **Apply on merge** from the same commit that was planned, ideally using the saved plan file so what was approved is what is applied.
- **Use OIDC federation** from CI to the cloud provider, with a role per stack scoped to the resources that stack manages.
- **Only CI applies to production.** Humans get read-only access plus a documented break-glass path.

Orchestration tools such as Atlantis, Terraform Cloud/HCP Terraform, Spacelift, env0, or Terragrunt can handle locking, plan comments, and dependency ordering between stacks. The choice matters less than enforcing a single path to apply.

## Drift detection

Drift happens when someone changes infrastructure outside Terraform: a console hotfix during an incident, an automated process, or a resource another tool manages. Undetected drift turns the next routine apply into a surprise.

Run a scheduled plan for every stack and alert on non-empty diffs:

```bash
#!/usr/bin/env bash
set -uo pipefail
terraform init -input=false -lockfile=readonly >/dev/null
terraform plan -input=false -lock=false -refresh=true -detailed-exitcode -out=drift.tfplan
code=$?
case $code in
  0) echo "No drift" ;;
  2) echo "Drift detected"; terraform show -no-color drift.tfplan > drift.txt; exit 2 ;;
  *) echo "Plan failed"; exit 1 ;;
esac
```

`-detailed-exitcode` returns `0` for no changes, `1` for errors, and `2` when changes are present. Send exit code `2` to the owning team's channel with the diff.

When drift is found, decide explicitly: either **codify** the change in Terraform, or **revert** it by applying. Do not let drift sit. For attributes that are legitimately managed elsewhere (for example, an autoscaler adjusting desired capacity), use `lifecycle { ignore_changes = [...] }` narrowly and document why.

## Policy as code

Code review catches logic errors; it is unreliable for catching a missing encryption flag on resource 214 of a large plan. Policy checks on the **plan JSON** make guardrails consistent.

With Conftest and OPA (Rego):

```rego
package terraform.s3

import rego.v1

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type == "aws_s3_bucket_public_access_block"
  rc.change.after.block_public_acls == false
  msg := sprintf("%s must block public ACLs", [rc.address])
}

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type == "aws_security_group_rule"
  rc.change.after.type == "ingress"
  "0.0.0.0/0" in rc.change.after.cidr_blocks
  rc.change.after.from_port <= 22
  rc.change.after.to_port >= 22
  msg := sprintf("%s opens SSH to the internet", [rc.address])
}
```

```bash
terraform show -json tfplan > tfplan.json
conftest test tfplan.json --policy policy/
```

Alternatives include Sentinel in HCP Terraform, and scanners such as Checkov or Trivy for a broad built-in rule set. A practical split: use a scanner for common misconfigurations, and write custom Rego only for organization-specific rules such as required tags, approved regions, or allowed instance families.

Policy failures should block apply, with a documented exception process for cases where a rule genuinely does not fit.

## Common mistakes

- One giant state for an entire environment, shared by every team.
- Modules that are thin wrappers exposing every argument, with no opinions.
- Unpinned module and provider versions, so a routine plan picks up breaking changes.
- `terraform_remote_state` everywhere, coupling stacks and leaking secrets.
- Humans applying from laptops with personal credentials.
- No drift detection, so console hotfixes linger until the next apply reverts them by surprise.

## Where to start

- [ ] Map current state files to owners and blast radius; split the largest one first.
- [ ] Adopt a resource, pattern, and root module structure with pinned versions.
- [ ] Move state to an encrypted, versioned backend with locking and narrow IAM.
- [ ] Replace `terraform_remote_state` with explicit published outputs.
- [ ] Run plan on PR and apply on merge from CI only, with a role per stack.
- [ ] Schedule nightly drift detection and route diffs to owners.
- [ ] Add policy checks against plan JSON that block apply on violations.

If you want help restructuring Terraform for more teams and less risk, Avero can help.
