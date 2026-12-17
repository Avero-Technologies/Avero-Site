---
title: "SOC 2 Readiness for Engineering Teams: What the Audit Actually Asks of You"
slug: "soc-2-readiness-for-engineering-teams"
date: "2026-09-15"
category: "Compliance"
author: "Avero Engineering"
excerpt: "SOC 2 is less about paperwork than about proving your engineering controls operate consistently. What auditors look for in access, change, and monitoring, how Type I and Type II differ, and how to automate the evidence."
tags: ["SOC 2", "Compliance", "Audit Readiness", "Evidence Automation"]
readingTime: "6 min read"
featured: false
---

The first SOC 2 request usually arrives through sales: a prospect's security questionnaire asks for "your latest SOC 2 report", and suddenly an engineering team that has never thought about auditors has a deadline. The instinct is to buy a compliance platform, connect it to everything, and hope the dashboard turns green.

That helps, but it skips the part that matters. A SOC 2 report is an independent auditor's opinion on whether **your** controls are designed well and, for Type II, whether they **actually operated** over a period of time. Most of those controls live in engineering: who can access production, how changes reach it, how you notice when something goes wrong. If those practices are real, the audit is mostly an evidence exercise. If they are not, no tool will fake them for long.

A note before we start: Avero is not a CPA firm and does not issue SOC 2 reports. We help engineering teams get ready. The attestation itself must come from a licensed CPA firm.

## What SOC 2 is, precisely

- SOC 2 is an attestation framework from the **AICPA** (American Institute of Certified Public Accountants).
- Reports are evaluated against the **Trust Services Criteria (TSC)**, which cover five categories: **Security, Availability, Processing Integrity, Confidentiality, and Privacy**.
- **Security** (also called the Common Criteria, CC1 to CC9) is mandatory. The other four are optional and chosen based on what you promise customers.
- The criteria describe **what** must be achieved, not **how**. You design your own controls and the auditor tests them against the criteria.

That last point is important. There is no official SOC 2 checklist that says "use MFA" or "scan containers". There are criteria such as restricting logical access and managing changes, and your controls are your answer to them.

## Type I versus Type II

- **Type I** evaluates whether your controls are suitably **designed** and implemented **at a point in time**. It is faster and useful as a first milestone.
- **Type II** evaluates whether those controls **operated effectively over a period**, commonly somewhere between three and twelve months. Auditors sample evidence from across that window.

Many enterprise customers ultimately expect Type II. A common path is a Type I to unblock early deals, followed by a Type II observation period that starts once controls are stable. The practical consequence for engineering: **a Type II tests your habits, not your good intentions.** A control that worked in the month before the audit and lapsed afterward is an exception in the report.

## What auditors look for in engineering

The Common Criteria span governance, risk, and HR topics, but a large share of testing lands on a few engineering areas.

### Logical access (CC6)

- Access to production systems, cloud consoles, databases, and source code is granted based on role and approved before it is given.
- Authentication is strong, typically SSO with MFA.
- Access is removed promptly when people leave or change roles.
- Access is reviewed periodically, often quarterly, with evidence that the reviewer acted on findings.
- Privileged access is limited and logged.

What this means in practice: one identity provider, groups mapped to roles, no shared accounts, no long-lived personal cloud keys, and a recorded access review.

### Change management (CC8)

- Changes to production are authorized, tested, and approved before deployment.
- Developers cannot push unreviewed changes directly to production.
- Emergency changes have a defined process and are reviewed after the fact.

The easiest way to satisfy this is to make your pipeline the control. Branch protection requiring pull request review and passing checks, with deployments only from the protected branch, produces evidence automatically. A Terraform snippet for GitHub branch protection:

```hcl
resource "github_branch_protection" "main" {
  repository_id  = github_repository.api.node_id
  pattern        = "main"
  enforce_admins = true

  required_pull_request_reviews {
    required_approving_review_count = 1
    dismiss_stale_reviews           = true
    require_code_owner_reviews      = true
  }

  required_status_checks {
    strict   = true
    contexts = ["ci/test", "ci/security-scan"]
  }
}
```

Managing this as code also gives you a history of when protection settings changed and who changed them.

### System operations and monitoring (CC7)

- You log security-relevant events and retain them.
- You monitor for anomalies and vulnerabilities, and act on them within defined timeframes.
- You have an incident response process, and you can show it was followed when incidents occurred.

Expect to show centralized logging, alerting that routes to a human, a vulnerability management SLA with evidence of remediation, and incident tickets or postmortems.

### Risk mitigation and vendors (CC9) and availability

If you include the Availability category, auditors will look at backups, restore testing, capacity monitoring, and disaster recovery plans. A backup that has never been restored is weak evidence; a dated restore test with results is strong evidence.

## Writing controls that survive a Type II

Good control statements are specific, owned, and testable. Compare:

- Weak: "Access is reviewed regularly."
- Strong: "The Head of Platform reviews access to AWS production accounts, the production database, and GitHub organization owners each quarter. Removals identified are completed within five business days and recorded in the access review ticket."

The strong version tells the auditor exactly what to sample and tells your team exactly what to do. Avoid over-committing: if you write "all vulnerabilities are fixed within 7 days", every 8-day fix is an exception. Set SLAs you can meet consistently, by severity.

## Automating evidence

The most expensive part of a Type II is not the controls; it is collecting proof that they ran, repeatedly, for months. Automate wherever the evidence already exists in a system.

| Control area | Evidence | Source |
|---|---|---|
| Access provisioning | Group membership changes with approval | IdP logs, ticketing system |
| MFA enforcement | Policy configuration export | IdP admin API |
| Change management | Merged PRs with approvals and checks | Git host API |
| Deployment control | Deploy logs tied to commits | CI/CD system |
| Logging | Trail and log retention configuration | Cloud config APIs |
| Vulnerability management | Findings with open and close dates | Scanner, ticketing system |
| Backups | Backup job history, restore test records | Cloud backup service, runbooks |

A small scheduled job can capture point-in-time configuration as dated evidence. For example, exporting AWS CloudTrail and password policy settings monthly:

```bash
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date -u +%Y-%m-%d)
OUT="evidence/aws/${STAMP}"
mkdir -p "$OUT"

aws cloudtrail describe-trails --include-shadow-trails > "$OUT/cloudtrail-trails.json"
aws cloudtrail get-trail-status --name org-trail > "$OUT/cloudtrail-status.json"
aws iam get-account-password-policy > "$OUT/iam-password-policy.json" || true
aws iam generate-credential-report >/dev/null && sleep 5
aws iam get-credential-report --query Content --output text | base64 -d > "$OUT/credential-report.csv"

aws s3 cp --recursive "$OUT" "s3://acme-audit-evidence/aws/${STAMP}/"
```

Store evidence in a bucket with versioning and object lock or restricted delete permissions, so evidence cannot be quietly altered. Compliance automation platforms do much of this through integrations and are worth evaluating, but understand what each integration actually tests. A green check that "MFA is enabled" may only check the IdP policy, not exceptions for service accounts.

## A realistic readiness sequence

1. **Scope.** Decide which systems, environments, and Trust Services Categories are in scope. Smaller, well-defined scope is easier to defend.
2. **Gap assessment.** Map current practices to the criteria and list gaps honestly.
3. **Remediate.** Fix the gaps that matter: SSO and MFA everywhere, branch protection, centralized logging, access reviews, an incident process, vendor list, and core policies.
4. **Operate.** Run the controls for a few cycles before starting the audit window. Let quarterly reviews happen at least once.
5. **Type I or straight to Type II.** Choose based on customer pressure and how stable your controls are.
6. **Keep running.** SOC 2 is typically renewed annually, with each Type II covering a new period.

## Common mistakes

- **Copying policy templates that promise more than you do.** The auditor tests what your policies say.
- **Scoping everything.** Including legacy systems no customer data touches adds work without value.
- **Manual evidence collection.** Screenshots taken the week before fieldwork are stressful and incomplete.
- **Forgetting people controls.** Onboarding, offboarding, background checks where applicable, and security training all generate evidence too.
- **Treating the report as the goal.** The report reflects your security program; it does not replace it.

## Where to start

- [ ] Decide your scope and which Trust Services Categories customers actually need.
- [ ] Put every production system behind SSO with MFA and remove shared accounts.
- [ ] Enforce branch protection and deploy only from protected branches via CI.
- [ ] Centralize logs and define a retention period you can prove.
- [ ] Write specific, owned control statements with realistic SLAs.
- [ ] Automate evidence capture into tamper-resistant storage.
- [ ] Run one full quarter of controls before your Type II window opens.

If you want help getting engineering controls audit-ready before you engage a CPA firm, Avero can help.
