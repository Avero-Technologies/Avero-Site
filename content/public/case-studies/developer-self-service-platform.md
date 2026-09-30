---
slug: "developer-self-service-platform"
title: "Developer self-service platform"
summary: "A paved-road platform that cut environment lead time and encoded security defaults into every new service."
problem: "Service teams waited on tickets for environments, secrets, and pipeline templates, slowing delivery and creating inconsistent security posture."
context: "Anonymized multi-team product organization with growing microservice footprint."
architecture: "Self-service portal backed by GitOps, golden-path templates, policy-as-code, and automated environment provisioning."
technology:
  - "Kubernetes"
  - "GitOps"
  - "Terraform"
  - "OIDC"
  - "CI pipelines"
engineeringChallenge: "Designing defaults that were secure enough for security review yet flexible enough for product edge cases."
securityConsiderations: "Template-level SAST/SCA, secret injection patterns, and signed artifact promotion."
implementation: "Pilot with two product teams, then organization-wide rollout with office hours and scorecards."
results: "Median time-to-first-environment fell from weeks to under a day for pilot teams; security findings shifted earlier into pull requests."
lessonsLearned: "Platform adoption follows trust, publish SLOs and treat product teams as customers."
clientDisplayName: null
capabilities: ["platform", "engineering", "security"]
visibility: "public"
placeholder: false
seo:
  title: "Developer self-service platform"
  description: "Avero case study: paved-road developer platforms with secure delivery defaults."
---

## Where things stood

The organization had grown from a handful of services to dozens in a couple of years. The infrastructure team that had once set everything up by hand was now a ticket queue. A new service needed a repository, a pipeline, cloud resources, secrets, DNS, monitoring, and access for the team, and each of those was a separate request to a separate person.

Engineers adapted in the ways engineers always do. They copied an older service and changed the names. They reused a pipeline from a neighboring team, including its outdated base image and a secret that should never have been shared. Every service drifted a little further from every other one, and security reviews found the same problems again and again, late, when fixing them was expensive.

Leadership framed it as a speed problem. We saw it as a speed problem and a consistency problem with one root cause: there was no default path, so every team invented its own.

## How we approached it

We started by timing the journey rather than asking about it. We followed three recent new-service requests from first ticket to first production deploy and wrote down every wait, handoff, and manual step. The longest waits were not technical. They were approvals and queues for tasks that could have been automated with a sensible default.

We then interviewed a sample of product engineers about the last thing that frustrated them. The answers clustered around environments, secrets, and "I did not know how to do this the right way."

From that we set a narrow first goal: a new service should reach a production-ready environment through self-service, with security controls already in place, without filing a ticket. Everything else was secondary.

## Architecture decisions

### Golden paths as templates, not documentation

Documentation describing the right way is read once and forgotten. We encoded the right way into service templates for the two most common service types: an HTTP API and a background worker. A template generated the repository, pipeline, deployment manifests, dashboards, alerts, and a service catalog entry in one step.

### GitOps as the only way into clusters

Environment state lived in version control and was reconciled by a GitOps controller. Nobody applied changes to clusters by hand, including the platform team. That gave us an audit trail for free and made environments reproducible, which is what made ephemeral preview environments cheap enough to offer.

### Policy as code, with exceptions that expire

Security requirements became automated checks in the templates and admission policies in the clusters: no privileged containers, images only from the approved registry, resource limits set, required labels for ownership. Teams could request an exception, but every exception carried an owner and an expiry date.

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: require-owner-label
spec:
  validationFailureAction: Enforce
  rules:
    - name: owner-label-present
      match:
        any:
          - resources:
              kinds: [Deployment, StatefulSet]
      validate:
        message: "Every workload needs an owning team label."
        pattern:
          metadata:
            labels:
              team: "?*"
```

### Short-lived identity everywhere

Pipelines authenticated to the cloud with OIDC federation instead of stored keys, and workloads received secrets from a vault at runtime. This removed the most common finding from security reviews, copied long-lived credentials, at the source rather than by scanning for it afterward.

## Delivery

1. Built the first template with a pilot team who had a real service to launch, so feedback came from real work instead of a demo.
2. Added a second pilot team with different needs to test whether the defaults were flexible enough.
3. Published a service level objective for the platform itself, covering provisioning success rate and time to environment, and reported against it weekly.
4. Ran office hours and paired migrations for existing services rather than mandating a switch.
5. Introduced scorecards showing each service's alignment with the golden path, framed as information, not a ranking.

We deliberately did not build a custom portal user interface at first. A command-line flow and a catalog were enough to prove value. The polished interface came after adoption, not before it.

## What changed

For the pilot teams, getting a new environment went from a multi-week ticket chain to a same-day self-service flow, consistent with the headline result. New services started with pipelines, observability, and security controls already in place, so security findings moved earlier, into pull requests, where they were cheap to fix.

The platform team's work changed character. Instead of fulfilling requests, it improved the product that fulfilled them. Existing services migrated steadily, because the golden path was simply the easiest way to get things done.

The organization now tracks time to first deploy for a new service, golden-path adoption across services, exception counts and their age, and ticket volume to the platform team.

## What we would do differently

- Publish the platform's service level objective from the very first pilot. Trust grew fastest once teams could see the platform held itself to a standard.
- Budget more time for migrating existing services. New services adopted quickly; the long tail of old ones needed hands-on help.
- Treat template upgrades as a first-class feature. Services generated from an old template version drift, so an upgrade path matters as much as the initial scaffold.

> Adoption follows trust. Treat product teams as customers and publish the promises you make to them.
