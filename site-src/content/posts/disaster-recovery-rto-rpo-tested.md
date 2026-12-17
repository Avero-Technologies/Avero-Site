---
title: "Disaster Recovery You Have Actually Tested: RTO, RPO and Choosing a Strategy"
slug: "disaster-recovery-rto-rpo-tested"
date: "2026-09-02"
category: "Architecture"
author: "Avero Engineering"
excerpt: "A backup you have never restored is a hope, not a plan. How to set RTO and RPO per system, choose between backup and restore, pilot light, warm standby and active-active, and prove it all with regular restore tests."
tags: ["Disaster Recovery", "Business Continuity", "Backups", "AWS", "Resilience"]
readingTime: "7 min read"
featured: false
---

Most organizations can tell you that they have backups. Far fewer can tell you how long it would take to bring their core platform back in another region, who would do it, and when they last did it for real. That gap is where disaster recovery plans fail: not in the design document, but in the first hour of an actual event.

This post covers how to set recovery objectives that mean something, how to choose a DR strategy that matches them, and how to test recovery often enough that it works when you need it.

## RTO and RPO, defined carefully

- **Recovery Time Objective (RTO):** the maximum acceptable time between the start of a disruption and the service being usable again.
- **Recovery Point Objective (RPO):** the maximum acceptable amount of data loss, measured in time. An RPO of 15 minutes means you can lose at most the last 15 minutes of writes.

Two clarifications prevent a lot of confusion:

1. RTO is measured from the **start of the incident**, not from the moment someone decides to fail over. Detection time and decision time count. If it takes 40 minutes to get the right people on a call and agree to invoke DR, a 30-minute RTO is already gone.
2. RPO is set by **how often data leaves the failure domain**. Nightly snapshots copied to another region give an RPO of up to 24 hours plus copy time, regardless of how fast you can restore them.

## Set objectives per system, not per company

A single company-wide RTO forces you to over-engineer low-value systems or under-protect critical ones. Instead, classify systems into tiers with the business:

| Tier | Example systems | Example RTO | Example RPO |
|---|---|---|---|
| 1 | Payments, core transaction API, authentication | Minutes to 1 hour | Near zero to minutes |
| 2 | Customer portal, order history, internal tools used daily | A few hours | Up to an hour |
| 3 | Reporting, analytics, batch jobs | A day or more | Up to 24 hours |

These figures are illustrative; the right numbers come from the cost of downtime and data loss for your business, and from any regulatory or contractual obligations. Write the agreed targets down and get them signed off. They drive every design decision that follows.

Also map **dependencies**. A Tier 1 API that relies on a Tier 3 configuration service is effectively Tier 3 during a disaster. DNS, identity provider, secrets management, container registry and CI/CD access are common hidden dependencies.

## The four DR strategies

The common framing, used for example in AWS's disaster recovery guidance, describes four strategies on a spectrum of cost and recovery speed.

### 1. Backup and restore

Data is backed up and copied to another region (or account). Infrastructure is recreated from code only when needed.

- **RTO:** hours, sometimes longer, depending on data volume and automation.
- **RPO:** the backup interval plus copy lag; continuous backup or point-in-time recovery can reduce it.
- **Cost:** lowest. You pay mostly for storage.
- **Requirement:** infrastructure as code that can actually build a full environment in the recovery region, and tested restore runbooks.

### 2. Pilot light

The core data layer is replicated continuously to the recovery region (for example, a cross-region database replica), but application compute is off or minimal. In a disaster you scale up compute around the already-live data.

- **RTO:** tens of minutes to hours.
- **RPO:** seconds to minutes, determined by replication lag.
- **Cost:** low to moderate.

### 3. Warm standby

A scaled-down but fully functional copy of the production environment runs continuously in the recovery region. It can serve traffic immediately at reduced capacity and is scaled up during failover.

- **RTO:** minutes.
- **RPO:** seconds to minutes.
- **Cost:** moderate to high. Because it runs all the time, it is also much easier to test.

### 4. Multi-site active-active

Two or more regions serve production traffic simultaneously. Losing one region means shifting traffic to the others.

- **RTO:** potentially near zero for regional failures.
- **RPO:** near zero, depending on the data replication model.
- **Cost:** highest, and the real cost is complexity: data consistency, conflict resolution, global routing and deployment coordination.

Active-active is a significant architectural commitment. Many teams are better served by warm standby for Tier 1 and backup and restore for everything else.

## Remember what replication does not protect you from

Replication protects against **losing a location**. It does not protect against **corrupting data**. If someone runs a bad migration, or ransomware encrypts your database, replication copies the damage to the standby within seconds.

You need both:

- **Replication** for regional or infrastructure failures.
- **Immutable, versioned, point-in-time backups**, ideally in a separate account with restricted access, for logical corruption, deletion and malicious activity.

On AWS, that typically means AWS Backup with cross-account and cross-region copies, and backup vault lock to make recovery points immutable for their retention period. Equivalent controls exist on other clouds.

```hcl
resource "aws_backup_vault" "dr" {
  provider    = aws.dr_region
  name        = "dr-vault"
  kms_key_arn = aws_kms_key.backup_dr.arn
}

resource "aws_backup_vault_lock_configuration" "dr" {
  provider            = aws.dr_region
  backup_vault_name   = aws_backup_vault.dr.name
  min_retention_days  = 14
  max_retention_days  = 365
  changeable_for_days = 3   # after this grace period, the lock cannot be removed
}

resource "aws_backup_plan" "tier1" {
  name = "tier1-daily"

  rule {
    rule_name         = "daily"
    target_vault_name = aws_backup_vault.primary.name
    schedule          = "cron(0 2 * * ? *)"

    lifecycle {
      delete_after = 35
    }

    copy_action {
      destination_vault_arn = aws_backup_vault.dr.arn
      lifecycle {
        delete_after = 35
      }
    }
  }
}
```

Treat vault lock settings with care: once the grace period passes in compliance mode, the lock cannot be removed, by design.

## Testing: the only part that counts

### Test restores, not backups

A successful backup job proves only that bytes were written somewhere. A restore test proves you can get a working system back. Automate restore tests on a schedule:

1. Restore the latest recovery point into an isolated account or VPC.
2. Run integrity checks: the database starts, row counts and checksums on key tables are plausible, the application can connect and run a read-only smoke test.
3. Record the elapsed time. That is your measured restore time, which feeds into your real RTO.
4. Tear everything down.

```bash
#!/usr/bin/env bash
set -euo pipefail

SNAPSHOT_ID=$(aws rds describe-db-cluster-snapshots \
  --db-cluster-identifier prod-orders \
  --query 'reverse(sort_by(DBClusterSnapshots,&SnapshotCreateTime))[0].DBClusterSnapshotIdentifier' \
  --output text)

START=$(date +%s)

aws rds restore-db-cluster-from-snapshot \
  --db-cluster-identifier restore-test-orders \
  --snapshot-identifier "$SNAPSHOT_ID" \
  --engine aurora-postgresql \
  --db-subnet-group-name restore-test-subnets \
  --vpc-security-group-ids sg-0restoretest

aws rds create-db-instance \
  --db-instance-identifier restore-test-orders-1 \
  --db-cluster-identifier restore-test-orders \
  --db-instance-class db.r6g.large \
  --engine aurora-postgresql

aws rds wait db-instance-available --db-instance-identifier restore-test-orders-1

./verify-orders-db.sh restore-test-orders   # row counts, checksums, smoke queries

echo "Restore verified in $(( $(date +%s) - START )) seconds"
```

AWS Backup also offers a managed restore testing feature that can run scheduled restores and report on them; use it, or your own pipeline, but make sure someone reviews the results and failures raise an alert.

### Run failover exercises

Restore tests cover data. Failover exercises cover the whole system and the people:

- **Tabletop exercise:** walk through a scenario with the on-call team using the runbook. Cheap, and it surfaces missing steps and unclear ownership quickly.
- **Component failover:** promote a database replica, fail a single service over to the standby region.
- **Full regional failover:** route production (or a meaningful share of it) to the recovery region and run there for a set period. Start in a low-traffic window.

After every exercise, write a short report: what worked, what broke, measured RTO and RPO against targets, and actions with owners.

## Common DR mistakes

- RTO and RPO were never agreed with the business, so nobody knows if the design is good enough.
- Backups live in the same account as production, with the same administrator credentials.
- Infrastructure as code exists but has never been applied to the recovery region, and it hard-codes region-specific IDs.
- Service quotas in the recovery region are far below what production needs.
- The runbook depends on a tool or system that is itself down in the disaster scenario.
- DNS TTLs are long, so failover takes hours to reach clients.
- Failback (returning to the primary region) was never planned.

## Where to start

1. List your systems, assign tiers, and agree on RTO and RPO with the business owners.
2. Map dependencies for each Tier 1 system, including identity, DNS, secrets and CI/CD.
3. Make sure every critical datastore has immutable backups in a separate account, copied to a second region.
4. Automate a weekly or monthly restore test for at least your most critical database and record the measured restore time.
5. Run a tabletop exercise this quarter, then plan a real failover test for a Tier 1 service.

Disaster recovery is not a document; it is a capability you exercise. If you want help defining objectives, designing a strategy or running your first failover test, Avero can work alongside your team.
