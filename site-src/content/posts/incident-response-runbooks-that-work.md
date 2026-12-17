---
title: "Incident Response Runbooks That Actually Work at 3 a.m."
slug: "incident-response-runbooks-that-work"
date: "2026-11-10"
category: "Incident Response"
author: "Avero Engineering"
excerpt: "A runbook is only useful if a tired engineer can follow it under pressure. How to define severity levels, assign roles, structure runbooks, run communications, drill the process, and write blameless postmortems that change something."
tags: ["Incident Response", "Runbooks", "On-Call", "Postmortems", "SRE"]
readingTime: "7 min read"
featured: false
---

Most incident response documents are written for auditors, not for responders. They are long, they describe principles rather than actions, and they live in a wiki nobody can find when the pager fires. The real test of a runbook is simple: can an engineer who was asleep five minutes ago, and who has never seen this failure before, follow it and make things better rather than worse?

This post covers the parts of incident response that determine whether that test passes: severity levels, roles, runbook structure, communication, drills, and postmortems. It applies equally to reliability incidents and security incidents, with a few security-specific notes along the way.

## Start with severity levels everyone can apply

Severity decides who gets woken up, how fast, and who needs to be told. If two engineers would classify the same incident differently, your levels are too vague.

Define them by **customer and business impact**, not by technical symptoms:

| Severity | Definition | Response | Comms |
|---|---|---|---|
| SEV1 | Core service unavailable or data integrity/confidentiality at risk for many customers | Page immediately, incident commander assigned, all hands as needed | Status page and leadership within agreed window |
| SEV2 | Major feature degraded, or a subset of customers significantly affected | Page on-call, incident commander assigned | Status page if customer-visible |
| SEV3 | Minor degradation, workaround available | Business hours, ticket | Internal only |
| SEV4 | Cosmetic or no current customer impact | Backlog | None |

Rules that reduce argument:

- **When in doubt, go higher.** Downgrading is cheap; under-reacting is not.
- **Any suspected security breach starts at SEV2 or above** until proven otherwise.
- **Severity can change** during an incident, and the change is announced in the incident channel.

## Assign roles, not heroes

Incidents go badly when the person debugging is also the person updating stakeholders and deciding whether to roll back. Separate the roles, even if one person holds several in a small team:

- **Incident Commander (IC):** owns the incident. Coordinates, makes decisions, keeps the timeline moving. Does not debug.
- **Operations / Technical Lead:** investigates and applies fixes. Proposes actions; the IC approves risky ones.
- **Communications Lead:** writes internal and external updates on a fixed cadence.
- **Scribe:** records the timeline, decisions, and actions with timestamps. Often the IC in small teams, aided by chat logs.

For security incidents, add early: **legal or privacy counsel**, because notification obligations under regulations and contracts can start a clock, and **a forensic lead** responsible for evidence preservation.

The IC role should be rotated and trained. Anyone on the on-call rotationtion should be able to step into it.

## The anatomy of a useful runbook

A runbook covers one alert or one failure scenario. Keep each one short, scannable, and action-first. A template:

```markdown
# Runbook: payments-api high 5xx rate

**Alert:** payments_api_5xx_ratio > 2% for 5m
**Severity guide:** SEV2 by default; SEV1 if checkout success rate < 90%
**Owner:** Payments team · Last tested: 2026-10-02
**Dashboards:** <link to service dashboard> · <link to dependency map>

## 1. Confirm impact (2 minutes)
- Check checkout success rate panel. Is this customer-visible?
- Declare an incident in #incidents if yes.

## 2. Quick checks
- Recent deploy? `kubectl rollout history deploy/payments-api -n payments`
- Dependency health: database, card processor status page, cache.

## 3. Mitigations (safest first)
- Roll back the last deploy:
  `kubectl rollout undo deploy/payments-api -n payments`
- Scale out if saturation: `kubectl scale deploy/payments-api -n payments --replicas=12`
- Enable degraded mode flag `payments.async_capture=true`

## 4. Escalate if not mitigated in 15 minutes
- Page payments secondary, then database on-call.

## 5. Do not
- Do not restart the database primary without the DB on-call.
```

What makes this work:

- **Mitigation before diagnosis.** The goal in the first minutes is to stop the bleeding. Root cause can wait.
- **Copy-pasteable commands** with real names, not placeholders the responder has to work out.
- **Explicit escalation timers**, so nobody struggles alone for an hour.
- **A "do not" section** for actions that look tempting but cause harm.
- **"Last tested" date and owner**, so stale runbooks are visible.

Link the runbook directly from the alert. If your alerting tool supports annotations, put the URL there:

```yaml
- alert: PaymentsApiHigh5xx
  expr: |
    sum(rate(http_requests_total{service="payments-api",code=~"5.."}[5m]))
      / sum(rate(http_requests_total{service="payments-api"}[5m])) > 0.02
  for: 5m
  labels:
    severity: page
  annotations:
    summary: "payments-api 5xx ratio above 2%"
    runbook_url: "https://runbooks.internal/payments/high-5xx"
```

An alert without a runbook is a candidate for deletion or demotion.

## Security incident runbooks are different

Security incidents add two concerns that reliability runbooks rarely have: **an adversary who may be watching**, and **evidence that must be preserved**. NIST SP 800-61 describes the classic phases (preparation; detection and analysis; containment, eradication, and recovery; post-incident activity), and its later revision aligns incident response with the NIST CSF 2.0 functions. The practical adjustments are:

- **Preserve before you destroy.** Snapshot disks, export logs, and capture memory where feasible before terminating instances or rotating access.
- **Contain quietly when needed.** If you suspect an active intruder, coordinate containment so you do not tip them off before you can cut all their access at once.
- **Use out-of-band communication** if your primary chat or email may be compromised.

A containment snippet for a suspected compromised AWS access key, which disables rather than deletes so evidence remains:

```bash
aws iam update-access-key --user-name ci-legacy --access-key-id AKIA... --status Inactive

# Review what the key did recently
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIA... \
  --start-time "$(date -u -d '-7 days' +%Y-%m-%dT%H:%M:%SZ)" --max-results 50
```

`lookup-events` only covers management events from the last 90 days in one region; for a full investigation, query your organization trail in your log store.

## Communications on a cadence

Silence is the biggest source of stakeholder anxiety during incidents. Commit to updates on a fixed cadence, for example every 30 minutes for SEV1, even when there is nothing new.

A simple update format:

```text
[SEV1] Checkout failures | Update 3 | 14:30 UTC
Impact: Some customers cannot complete checkout. Card payments only.
Status: Mitigating. Rolled back 14:05 deploy; error rate falling.
Next: Confirm recovery, then investigate root cause.
Next update: 15:00 UTC or sooner if status changes.
IC: <name>
```

Prepare status page templates in advance, approved by whoever must approve external wording. Writing customer-facing language from scratch during a SEV1 is slow and risky.

## Drills: practice before it is real

Runbooks rot. Systems change, commands break, dashboards move. The only reliable way to find out is to use them.

- **Tabletop exercises:** walk through a scenario on a call. Cheap, good for testing roles, decisions, and communications, including with leadership and legal.
- **Game days:** inject real failures in a staging or carefully controlled production environment and have on-call respond using only the runbooks.
- **Runbook reviews:** every runbook has an owner and a review interval. A runbook not tested within its interval is flagged.

After each drill, fix what broke. A drill that produces no changes either went perfectly or was not realistic enough.

## Blameless postmortems that change something

A postmortem exists to make the system safer, not to assign fault. "Blameless" does not mean nobody is accountable; it means you assume people acted reasonably given what they knew, and you look for the conditions that made the failure possible.

A structure that works:

1. **Summary:** what happened and the impact, in a few sentences.
2. **Timeline:** timestamps from detection to resolution, built from the scribe's notes and logs.
3. **Contributing factors:** usually several. Avoid stopping at "human error"; ask why the error was easy to make and hard to catch.
4. **What went well:** detection, tooling, or decisions worth keeping.
5. **Action items:** each with an owner, a due date, and a ticket. Prefer actions that change systems (guardrails, automation, alerts) over actions that ask people to be more careful.

Track postmortem action items to completion and review them in a regular operations meeting. Unfinished actions are the most common reason the same incident happens twice.

## Common mistakes

- Severity definitions based on technical symptoms that responders argue about.
- The most senior engineer acting as IC and lead debugger at the same time.
- Runbooks that explain architecture but never say what to type.
- Deleting compromised resources before preserving evidence.
- Postmortems that end with "be more careful" as the action item.

## Where to start

- [ ] Write severity levels based on customer impact and publish them.
- [ ] Define IC, Ops Lead, Comms Lead, and Scribe roles and train on-call in the IC role.
- [ ] Add a `runbook_url` to every paging alert, and demote alerts without one.
- [ ] Convert your top five incident types into action-first runbooks with escalation timers.
- [ ] Create a separate security incident runbook with evidence preservation steps.
- [ ] Prepare status page and stakeholder update templates in advance.
- [ ] Run a tabletop exercise this quarter and a game day next quarter.
- [ ] Track postmortem action items to closure.

If you want help building runbooks or running your first tabletop exercise, Avero can help.
