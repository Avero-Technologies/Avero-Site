---
title: "Policy as Code with OPA and Kyverno: Admission Control and CI Checks That Agree"
slug: "policy-as-code-with-opa-kyverno"
date: "2026-10-23"
category: "DevSecOps"
author: "Avero Engineering"
excerpt: "Security rules written in a wiki get ignored; rules written as code get enforced. How to choose between OPA Gatekeeper, Kyverno and built-in admission policies, run the same rules in CI and in the cluster, and roll out enforcement without breaking deployments."
tags: ["Policy as Code", "OPA", "Kyverno", "Kubernetes", "CI/CD"]
readingTime: "6 min read"
featured: false
---

Most organizations already have policies: containers must not run as root, every resource needs an owner tag, production images must come from the internal registry. The problem is that these policies usually live in a document, and they are checked by a reviewer who is busy, tired or new. Policy as code turns those sentences into executable rules that run on every change, return the same answer every time, and explain themselves when they fail.

This post covers where to enforce policy, how to choose a policy engine, how to share rules between CI and the cluster, and how to roll out enforcement without causing an outage.

## Two enforcement points, one set of rules

Policy needs to run in two places:

- **In CI,** against Terraform plans, Kubernetes manifests and Helm output, so developers get feedback in the pull request, minutes after they write the code.
- **At admission,** in the Kubernetes API server, so that nothing reaches the cluster without passing the rules, whatever path it took: GitOps, a CI job, or a human with `kubectl`.

CI checks are about speed and developer experience. Admission control is the actual guarantee. You need both, and they should evaluate the **same rules** so that a change that passes CI does not get rejected at deploy time for a reason nobody saw coming.

## Choosing an engine

There are three common options for Kubernetes admission, and they are not mutually exclusive.

| Option | Policy language | Strengths | Watch out for |
| --- | --- | --- | --- |
| OPA Gatekeeper | Rego | General purpose; the same language works for Terraform, APIs and more | Rego has a learning curve |
| Kyverno | YAML with patterns and CEL | Kubernetes native; easy to read; can mutate and generate resources | Mostly Kubernetes focused |
| ValidatingAdmissionPolicy | CEL | Built into Kubernetes, no extra controller to run | Validation only; less tooling for reporting |

A reasonable default: if you need one policy language across Kubernetes, Terraform and other configuration, choose OPA. If your policies are almost all Kubernetes and the team prefers YAML, choose Kyverno. Use built-in `ValidatingAdmissionPolicy` for a small number of critical rules where you want no external dependency in the admission path.

## A Kyverno example

Requiring that containers run as non-root, written as a Kyverno `ClusterPolicy`:

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: require-run-as-non-root
  annotations:
    policies.kyverno.io/title: Require runAsNonRoot
    policies.kyverno.io/severity: high
spec:
  validationFailureAction: Audit
  background: true
  rules:
    - name: check-pod-security-context
      match:
        any:
          - resources:
              kinds: ["Pod"]
      exclude:
        any:
          - resources:
              namespaces: ["kube-system"]
      validate:
        message: "Pods must set securityContext.runAsNonRoot to true."
        pattern:
          spec:
            securityContext:
              runAsNonRoot: true
```

Kyverno automatically extends rules written for Pods to the controllers that create them (Deployments, StatefulSets, Jobs and so on), so developers see the failure on the resource they actually wrote. Recent Kyverno releases also allow the failure action to be set per rule; check the documentation for the version you run.

## An OPA example for Terraform

The same team might want to block public S3 buckets in Terraform. With Conftest, you can evaluate Rego policies against the JSON output of `terraform show`:

```rego
package terraform.s3

import rego.v1

deny contains msg if {
  some rc in input.resource_changes
  rc.type == "aws_s3_bucket_public_access_block"
  after := rc.change.after
  after != null
  not all_blocked(after)
  msg := sprintf("%s must block all public access", [rc.address])
}

all_blocked(cfg) if {
  cfg.block_public_acls
  cfg.block_public_policy
  cfg.ignore_public_acls
  cfg.restrict_public_buckets
}
```

And in the pipeline:

```bash
terraform plan -out=tfplan
terraform show -json tfplan > tfplan.json
conftest test tfplan.json --policy policy/terraform
```

Evaluating the plan rather than the HCL source matters: the plan has resolved variables, module outputs and defaults, so the policy sees what will actually be created.

## Share rules between CI and the cluster

The easiest way to keep CI and admission in agreement is to run the same policy files in both places.

- With **Kyverno,** the `kyverno apply` CLI command (or the `kyverno test` command for unit tests) evaluates cluster policies against rendered manifests in CI.
- With **Gatekeeper,** the `gator` CLI evaluates ConstraintTemplates and Constraints against manifests offline.
- With **OPA and Conftest,** you can share Rego libraries between Terraform and Kubernetes checks, though Gatekeeper's input format differs from raw manifests, so a thin adapter is usually needed.

A CI step for Kyverno, run against the output of your manifest rendering:

```bash
helm template api ./charts/api -f values-prod.yaml > rendered.yaml
kyverno apply ./policies/ --resource rendered.yaml
```

Version policies in their own repository, release them with tags, and have both the CI tooling and the cluster consume the same tag.

## Write policies like software

Policies are code, and they fail like code. Treat them that way:

- **Unit tests.** Every policy should have at least one passing and one failing fixture. Both Kyverno (`kyverno test`) and OPA (`opa test`) have native test runners.
- **Clear messages.** A failure message should state what is wrong and how to fix it, ideally with a link to the internal standard.
- **Severity and ownership metadata** on every policy, so reports can be filtered and questions go to the right team.
- **Code review by both security and platform engineers.** A badly written policy can block every deployment in the cluster.

A small Rego unit test:

```rego
package terraform.s3_test

import rego.v1
import data.terraform.s3

test_public_bucket_denied if {
  count(s3.deny) == 1 with input as {"resource_changes": [{
    "address": "aws_s3_bucket_public_access_block.logs",
    "type": "aws_s3_bucket_public_access_block",
    "change": {"actions": ["create"], "after": {
      "block_public_acls": true, "block_public_policy": false,
      "ignore_public_acls": true, "restrict_public_buckets": true}}
  }]}
}
```

## Roll out enforcement in stages

Turning on a new policy in enforce mode across an existing cluster is how platform teams end up in incident reviews. A safer sequence:

1. **Audit mode.** Deploy the policy in audit mode (`Audit` in Kyverno, `dryrun` or `warn` enforcement action in Gatekeeper). Nothing is blocked; violations are recorded in policy reports or constraint status.
2. **Fix existing violations.** Use the reports to open tickets with owning teams. Add narrow, documented exceptions where a workload has a genuine need.
3. **Warn in CI.** Make the CI check visible but non-blocking, so new violations stop appearing.
4. **Enforce in CI,** then **enforce at admission,** starting with non-production clusters.

Plan the admission controller's own failure behavior too. If the policy webhook is unavailable, the API server either rejects requests (fail closed) or lets them through (fail open), based on the webhook's `failurePolicy`. Fail closed is safer but can block deployments during an outage of the policy engine, so run it with multiple replicas, a PodDisruptionBudget and resource requests, and exclude critical system namespaces.

## Exceptions are part of the design

Some workloads legitimately need privileges: a CNI agent, a log collector reading host paths. Handle these with explicit, reviewable exceptions (Kyverno `PolicyException` resources, or excluded namespaces and labels in Gatekeeper constraints) stored in Git with an owner and a reason. Avoid broad exclusions like "anything in namespaces starting with `platform-`", which become a loophole.

## Common mistakes

- **Enforcing on day one** without an audit period.
- **Only checking in CI,** leaving `kubectl apply` from a laptop as an unchecked path.
- **Policies without tests,** which break silently when the engine or the schema changes.
- **Vague error messages** like "policy violation", which send developers to the platform team's chat channel for every failure.
- **Running the policy webhook as a single replica** with fail closed, turning a pod eviction into a cluster-wide deployment freeze.

## Where to start

- [ ] Write down five rules you already expect teams to follow.
- [ ] Choose an engine based on where you need policy (Kubernetes only, or Kubernetes plus Terraform).
- [ ] Implement those five rules with tests, in a dedicated policy repository.
- [ ] Deploy them in audit mode and review the reports with owning teams.
- [ ] Add the same policies to CI as a non-blocking check, then make them blocking.
- [ ] Move to enforce at admission, cluster by cluster, with a highly available controller.

If you want help designing a policy-as-code program that developers can live with, Avero can help.
