---
slug: "secure-multi-cloud-landing"
title: "Secure multi-cloud landing zone"
summary: "Identity-first landing zones with shared guardrails across two cloud providers for a regulated SaaS scale-up."
problem: "The organization needed consistent identity, network, and logging baselines across AWS and Azure without freezing product delivery."
context: "Anonymized regulated SaaS company expanding into a second cloud while preparing for enterprise customer reviews."
architecture: "Hub-and-spoke network pattern, centralized identity federation, shared logging account, and environment-scoped workload accounts with policy-as-code gates."
technology:
  - "AWS"
  - "Azure"
  - "Terraform"
  - "OIDC"
  - "SIEM integration"
engineeringChallenge: "Aligning two cloud models to one control catalog without duplicating every operational runbook."
securityConsiderations: "Least-privilege roles, break-glass procedures, encrypted transit/logs, and continuous posture scanning."
implementation: "Phased rollout: identity and logging first, then network spokes, then workload migration with automated compliance checks in CI."
results: "Reduced environment provisioning time from weeks to days and produced a reusable architecture pack for subsequent regions."
lessonsLearned: "Shared control language matters more than identical cloud services; invest early in documentation and evidence packs."
clientDisplayName: null
capabilities: ["cloud", "security", "platform"]
visibility: "public"
placeholder: false
seo:
  title: "Secure multi-cloud landing zone"
  description: "Avero case study: identity-first multi-cloud landing zones with shared security guardrails."
---

## Where things stood

The company had grown up on AWS. Its first enterprise deals came with a requirement to run parts of the service in Azure, close to where those customers already operated. At the same time, security questionnaires were getting longer and more specific, and the answers were increasingly "it depends which account you mean."

The existing AWS estate had evolved account by account. Some accounts had centralized logging, some did not. Network ranges overlapped in places, which made connecting anything to anything a project in itself. Access was a mix of single sign-on and a few long-lived IAM users that everyone agreed should go away eventually.

The risk was obvious: stand up Azure the same way, and the company would have two inconsistent estates instead of one. The constraint was just as clear. Product delivery could not stop while the foundations were rebuilt.

## How we approached it

We started from controls, not clouds. Together with the client's security lead, we wrote a single control catalog: who can access what and how, where logs go and how long they are kept, how networks connect, how data is encrypted, and what happens in an emergency. Each control was written in cloud-neutral language first, then mapped to how AWS and Azure implement it.

That catalog became the contract for everything else. It also became the core of the evidence pack for customer security reviews, which was the business outcome leadership cared about most.

We considered adopting each cloud's reference landing zone as-is. We used them as a starting point but not the end state, because the two reference designs make different assumptions, and the goal was one operating model rather than two good ones.

## Architecture decisions

### Identity first, one directory

Both clouds federate to a single identity provider. Human access is through groups mapped to roles, with no standing administrator access; elevated rights are requested, time-bound, and logged. Pipelines authenticate through workload identity federation rather than stored keys.

### Account and subscription vending

New environments are created through a vending module, never by hand. Each request produces an account or subscription that already has logging, baseline policies, budgets, network attachment, and ownership tags in place.

```hcl
module "workload_account" {
  source = "./modules/account-vending"

  name        = "payments-prod"
  environment = "prod"
  owner_team  = "payments"
  cost_center = "cc-1042"

  network = {
    attach_to_hub = true
    cidr          = "10.42.0.0/20"
  }

  baseline_policies = ["deny-public-storage", "require-encryption", "restrict-regions"]
}
```

### Hub-and-spoke networking with a real address plan

We allocated address space for both clouds and future regions up front, so connectivity never again depends on renumbering. Each cloud has a hub for shared egress, inspection, and connectivity; workloads live in spokes and cannot talk to each other unless explicitly allowed.

### Centralized, tamper-resistant logging

Audit and security logs from every account and subscription flow to a dedicated logging environment that workload teams cannot modify. The SIEM reads from there. Retention follows the control catalog, not whatever each service happened to configure.

### Guardrails at the organization level

Preventive policies such as region restrictions, blocked public storage, and required encryption are applied at the organization or management-group level, so they hold even if a workload account is misconfigured. Detective controls and posture scanning catch what prevention cannot.

## Delivery

1. Identity and logging first, in both clouds, because every later step depended on knowing who did what.
2. Network hubs and the address plan, followed by spokes for new workloads.
3. Account and subscription vending, with compliance checks running in CI against every infrastructure change.
4. Migration of existing AWS workloads into the new structure, one service group at a time, with the old accounts left in place until each move was verified.
5. The architecture pack: diagrams, the control catalog with per-cloud mappings, runbooks, and evidence for security reviews.

We deliberately kept Kubernetes platform choices and application-level refactoring out of scope. The foundations had to be right before anything was built on top of them.

## What changed

Provisioning a new environment went from weeks of tickets to days, consistent with the reported result, and every new environment arrived compliant rather than being made compliant later. Security questionnaires could be answered from one control catalog with evidence attached, instead of a round of investigation per customer.

When the company planned its next region, the architecture pack was reused almost unchanged. That reusability was the most valuable long-term outcome.

The client now tracks policy violations by account and severity, the age of open exceptions, how many environments were created through vending versus by hand, and the time to produce evidence for a security review.

## What we would do differently

- Write the break-glass procedure and rehearse it before it is needed. We documented it early but only drilled it late, and the first drill found gaps.
- Agree tagging standards before the first vending request, not after. Retrofitting tags onto early accounts cost more than it should have.
- Involve the team that answers customer security reviews from week one. Their questions shaped the evidence pack better than any framework did.

> A shared control language matters more than identical services. Two clouds can be one operating model if the controls are defined once.
