---
title: "NIST CSF 2.0 Govern Function for Startups: What It Asks For and How to Meet It"
slug: "nist-csf-2-govern-function-for-startups"
date: "2026-11-26"
category: "Compliance"
author: "Avero Engineering"
excerpt: "NIST CSF 2.0 added a sixth function, Govern, that puts cybersecurity strategy, roles, policy, oversight and supply chain risk at the center of the framework. A practical reading of each Govern category for a small, fast-moving company, with lightweight artifacts that satisfy the intent without a large compliance team."
tags: ["NIST CSF", "Governance", "Risk Management", "Compliance", "Startups"]
readingTime: "6 min read"
featured: false
---

The NIST Cybersecurity Framework (CSF) has long been a common language for describing security programs. Version 2.0, published by NIST in February 2024, made one structural change that matters a lot for smaller companies: it added a sixth function, **Govern**, alongside Identify, Protect, Detect, Respond and Recover.

Govern is about the decisions that sit above individual controls: who owns cybersecurity risk, what the organization's risk appetite is, which policies exist, how leadership oversees the program, and how risk from suppliers is managed. For a startup, this can sound like enterprise overhead. In practice, most of it can be met with a handful of short, honest documents and a few recurring meetings, as long as they reflect how the company actually operates.

First, a point of clarity. The CSF is a voluntary framework. There is no official "NIST CSF certification", and no organization can certify you against it. Companies use it to structure their program, to communicate with customers and boards, and to prepare for other assessments. Anyone claiming to certify CSF compliance is describing their own assessment, not a NIST credential.

## How CSF 2.0 is structured

CSF 2.0 organizes outcomes in three levels:

- **Functions:** Govern (GV), Identify (ID), Protect (PR), Detect (DE), Respond (RS), Recover (RC).
- **Categories** within each function, such as GV.PO (Policy).
- **Subcategories,** specific outcome statements within each category.

The framework describes outcomes, not specific controls. NIST publishes supporting resources alongside it, including implementation examples, informative references that map to other standards, and quick-start guides, including one aimed at small businesses. Those are worth reading next to this post.

Two other concepts help you plan:

- **Organizational Profiles:** a Current Profile (where you are) and a Target Profile (where you want to be), expressed in terms of CSF outcomes. The gap between them becomes your roadmap.
- **Tiers:** Partial, Risk Informed, Repeatable and Adaptive. Tiers describe how rigorous your risk governance and management practices are. A young company does not need to aim for the top tier everywhere.

## The six Govern categories, practically

Govern has six categories. For each, here is what it asks for in plain terms and what a minimal, credible artifact looks like at a startup.

### GV.OC: Organizational Context

**What it asks:** understand your mission, stakeholders, legal and regulatory requirements, and dependencies, and use that to inform cybersecurity decisions.

**Startup artifact:** a one or two page context statement. What the product does, what data it handles (customer personal data, payment data, health data), which laws and contracts apply (data protection law in your markets, customer security addenda, any sector rules), and which external services the business depends on to operate. Update it when you enter a new market or handle a new data type.

### GV.RM: Risk Management Strategy

**What it asks:** establish and communicate priorities, risk appetite and tolerance, and how cybersecurity risk fits into overall business risk decisions.

**Startup artifact:** a short risk appetite statement and a risk register. The statement should be specific enough to guide decisions, for example: "We do not accept risks that could expose customer data at scale. We accept moderate availability risk in internal tooling to preserve delivery speed." The register can be a spreadsheet or a tracker with columns for risk, owner, likelihood, impact, treatment and review date:

```yaml
- id: R-007
  risk: "Production database credentials shared by several services"
  owner: "Head of Platform"
  likelihood: medium
  impact: high
  treatment: mitigate
  plan: "Move to per-service IAM database authentication"
  target_date: "2027-02-28"
  status: in_progress
  last_reviewed: "2026-11-15"
```

### GV.RR: Roles, Responsibilities, and Authorities

**What it asks:** leadership takes responsibility for cybersecurity risk, roles and authorities are defined, and enough resources are allocated.

**Startup artifact:** a responsibility matrix, often a single table. Name the accountable executive (often the CTO or a co-founder), the person who runs the security program day to day, and owners for key areas such as cloud infrastructure, identity, endpoints, incident response and vendor reviews. Include security responsibilities in role descriptions and onboarding. Name roles, not just people, so the matrix survives turnover.

### GV.PO: Policy

**What it asks:** a cybersecurity policy is established based on context, strategy and priorities, communicated, enforced, and reviewed.

**Startup artifact:** a small set of short policies that match reality. An information security policy, an acceptable use policy, an access control policy and an incident response policy cover a lot of ground. Keep each to a few pages. A policy that says "all production access requires MFA and goes through SSO" is better than a long template that describes controls you do not have, because an assessor (or an incident) will test the gap.

Where possible, back policy statements with technical enforcement and evidence. If policy says production changes are peer reviewed, branch protection rules and pull request history are your evidence.

### GV.OV: Oversight

**What it asks:** results of risk management activities are used to review and adjust the strategy, and performance is evaluated.

**Startup artifact:** a recurring security review, quarterly is typical, with leadership present. A one-page agenda works well:

```text
Quarterly security review
1. Changes in context (new markets, data types, major customers)
2. Risk register: new, changed, closed, overdue
3. Incidents and near misses since last review
4. Progress against Target Profile roadmap
5. Decisions needed (accept, fund, defer) and owners
```

Keep the minutes. Recorded decisions, especially explicit risk acceptances with an owner and an expiry date, are the clearest evidence that oversight is real.

### GV.SC: Cybersecurity Supply Chain Risk Management

**What it asks:** identify, assess and manage risks from suppliers and third parties, including software and service providers, across the relationship life cycle.

This category is the largest in Govern and often the most relevant for cloud-native startups, which may depend on dozens of SaaS products, cloud services and open-source packages.

**Startup artifact:** a supplier inventory with a criticality tier, and a review process proportional to that tier:

| Tier | Example | Review |
| --- | --- | --- |
| Critical | Cloud provider, identity provider, payment processor | Review security reports (for example a SOC 2 report) annually, document contract security terms, plan for outage or exit |
| Important | Tools with access to customer data or source code | Security questionnaire or report at onboarding, SSO enforced, access reviewed |
| Low | Tools with no sensitive data | Basic onboarding check, SSO where available |

Software supply chain belongs here too: dependency scanning, SBOMs and controls on build pipelines are the technical side of the same category.

## Connecting Govern to the other five functions

Govern is not a separate paperwork track. It directs the rest of the framework. The risk register should drive which Protect and Detect outcomes you prioritize. Incident lessons from Respond and Recover should feed back into the risk register and policy reviews. When you build a Target Profile, start with Govern so that the rest of the target reflects your actual risk appetite.

## Common mistakes

- **Copying enterprise policy templates** that describe controls the company does not run.
- **A risk register nobody reviews.** Without the oversight loop, the register goes stale within a quarter.
- **No named accountable executive,** leaving security as "everyone's job" and therefore nobody's.
- **Treating supplier review as a one-time questionnaire** instead of a life cycle that includes offboarding.
- **Claiming "NIST CSF certified"** in sales material. The framework has no certification.

## Where to start

- [ ] Write a one-page organizational context statement.
- [ ] Draft a risk appetite statement and a risk register with owners.
- [ ] Publish a responsibility matrix naming the accountable executive.
- [ ] Consolidate policies into a small set that matches reality.
- [ ] Hold the first quarterly security review and record decisions.
- [ ] Build a supplier inventory with criticality tiers.
- [ ] Document a Current and Target Profile, starting with Govern.

Avero does not certify organizations against NIST CSF, but if you want help preparing a Current and Target Profile and building a practical governance program, Avero can help with readiness.
