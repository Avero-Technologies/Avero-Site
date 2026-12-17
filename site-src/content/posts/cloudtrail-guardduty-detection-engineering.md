---
title: "Detection Engineering on AWS: Useful CloudTrail and GuardDuty Alerts Without the Fatigue"
slug: "cloudtrail-guardduty-detection-engineering"
date: "2026-10-02"
category: "Cloud Security"
author: "Avero Engineering"
excerpt: "Turning on GuardDuty and shipping CloudTrail to a bucket is the start, not the finish. How to design AWS detections that responders trust: an organization-wide baseline, a small set of high-signal custom rules, routing by severity, and a review loop that keeps noise down."
tags: ["AWS", "CloudTrail", "GuardDuty", "Detection Engineering", "SIEM"]
readingTime: "7 min read"
featured: false
---

Most AWS environments we review have the raw ingredients for good detection. CloudTrail is on, GuardDuty is enabled in at least one region, and findings flow somewhere: a Slack channel, an email list, a SIEM. What is often missing is the engineering between those ingredients and a human. The result is a channel with hundreds of messages a week that nobody reads, and a real incident that sits unnoticed between two low-severity port probe findings.

Detection engineering is the discipline of treating alerts like software. Each detection has a purpose, an owner, a test, a known false positive profile and a response action. This post describes how to apply that discipline to CloudTrail and GuardDuty without building a large security operations team.

## Start with coverage, not rules

A detection you write is only as good as the telemetry underneath it. Before writing any custom rule, make sure the baseline is complete across the whole organization, not just the account where someone first clicked "Enable".

1. **An organization trail.** One multi-region CloudTrail trail created from the management account (or a delegated administrator), writing to a bucket in a dedicated log archive account. Member accounts cannot disable or modify it.
2. **Log file integrity and protection.** Enable log file validation, encrypt with a KMS key owned by the log archive account, and apply S3 Object Lock or a restrictive bucket policy so that a compromised workload account cannot delete evidence.
3. **GuardDuty in every account and every enabled region,** managed from a delegated administrator account with auto-enable for new members. Attackers like regions you do not use, because nobody is watching them.
4. **Data events where they matter.** Management events are on by default; S3 and Lambda data events are not. Enable them selectively for sensitive buckets rather than everywhere, since volume and cost grow quickly.

A Terraform sketch for the GuardDuty organization setup:

```hcl
resource "aws_guardduty_detector" "this" {
  enable                       = true
  finding_publishing_frequency = "FIFTEEN_MINUTES"
}

resource "aws_guardduty_organization_configuration" "this" {
  detector_id                      = aws_guardduty_detector.this.id
  auto_enable_organization_members = "ALL"
}

resource "aws_guardduty_organization_configuration_feature" "s3" {
  detector_id = aws_guardduty_detector.this.id
  name        = "S3_DATA_EVENTS"
  auto_enable = "ALL"
}
```

Apply this per region from the delegated administrator account. A module invoked once per enabled region keeps it manageable.

## Decide what a detection is for

Before writing a rule, write one sentence: "This detection tells us that X has probably happened, and the responder will do Y." If you cannot fill in Y, the rule belongs in a dashboard or a weekly report, not in a pager.

We find it helpful to sort candidate detections into three tiers:

- **Page:** high confidence that something bad is happening now, with a clear first action. Examples: the root user signs in, CloudTrail logging is stopped, GuardDuty reports instance credentials being used from outside AWS.
- **Ticket:** worth a human look within a business day. Examples: a new IAM user with console access, a security group opened to `0.0.0.0/0` on a non-web port, a KMS key scheduled for deletion.
- **Report:** context that helps hunting and audits but does not need an individual response. Examples: low-severity reconnaissance findings, unused access keys.

Most alert fatigue comes from putting ticket and report items into the page tier.

## A small set of high-signal custom rules

GuardDuty covers a lot of threat intelligence and anomaly detection that would be hard to build yourself. Custom rules should fill the gaps: actions that are legitimate API calls but should be rare in *your* environment. EventBridge receives CloudTrail management events in near real time, so simple rules can live there.

Root user activity is the classic starting point:

```json
{
  "detail-type": ["AWS Console Sign In via CloudTrail", "AWS API Call via CloudTrail"],
  "detail": {
    "userIdentity": {
      "type": ["Root"]
    }
  }
}
```

Tampering with the logging and detection plane itself is another:

```json
{
  "source": ["aws.cloudtrail", "aws.guardduty", "aws.config"],
  "detail-type": ["AWS API Call via CloudTrail"],
  "detail": {
    "eventName": [
      "StopLogging", "DeleteTrail", "UpdateTrail",
      "DeleteDetector", "DisassociateFromMasterAccount", "UpdateDetector",
      "StopConfigurationRecorder", "DeleteConfigurationRecorder"
    ]
  }
}
```

Note that EventBridge rules for CloudTrail events are regional. Global services such as IAM and the console sign-in deliver their events in `us-east-1`, so deploy those rules there in every account, or centralize events on an organization event bus.

Other rules that tend to earn their place:

- `CreateAccessKey` or `CreateLoginProfile` on an IAM user, in an environment that uses SSO for humans.
- `PutBucketPolicy` or `PutBucketAcl` that grants public access, paired with S3 Block Public Access at the account level so the rule rarely fires.
- `ScheduleKeyDeletion` or `DisableKey` on customer managed KMS keys.
- `ModifySnapshotAttribute` or `ModifyDBSnapshotAttribute` adding an external account ID, a common data exfiltration path.

## Route GuardDuty findings by severity and type

GuardDuty assigns each finding a numeric severity. A common, effective pattern is to send high-severity findings to the paging path and everything else to a ticket queue or SIEM:

```json
{
  "source": ["aws.guardduty"],
  "detail-type": ["GuardDuty Finding"],
  "detail": {
    "severity": [{ "numeric": [">=", 7] }]
  }
}
```

Severity alone is not enough. Some medium findings matter a lot in a given environment, and some high findings are expected (a security scanner you run yourself, for example). Maintain a small routing table keyed on finding type, with an explicit reason for each override. Finding types such as `UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS` deserve the page tier regardless of the numeric score.

## Suppress with precision, never broadly

Every environment has known benign activity: a vulnerability scanner that looks like a port sweep, a bastion that legitimately talks to unusual destinations. GuardDuty supports suppression rules (filters with an auto-archive action) and trusted IP lists. Use them, but keep them narrow.

- Suppress on a **combination** of finding type plus a specific resource tag, instance ID or IP, never on finding type alone.
- Record an owner and a review date for every suppression in the same Git repository as the rule.
- Archived findings are still stored. Review a sample of them each quarter to confirm the suppression is still correct.

A broad suppression is worse than a noisy alert, because it silently hides the next real event of that type.

## Make every alert carry its own context

The responder's first ten minutes are usually spent answering the same questions: which account, which role, who assumed it, what else did that principal do. Automate those answers. A Lambda function or a SOAR workflow can enrich an alert before it reaches a human:

- Account name and owning team, from AWS Organizations tags.
- For an assumed role, the source identity or session name, and the original SSO user if available.
- The last hour of API calls from the same access key or session, from CloudTrail Lake or Athena.

An Athena query over the CloudTrail table that pulls recent activity for a given access key:

```sql
SELECT eventtime, eventsource, eventname, awsregion,
       sourceipaddress, errorcode
FROM cloudtrail_logs
WHERE useridentity.accesskeyid = 'ASIAEXAMPLEKEYID'
  AND eventtime > to_iso8601(current_timestamp - interval '1' hour)
ORDER BY eventtime DESC
LIMIT 200;
```

Partition the CloudTrail table by account, region and date (partition projection works well here), or these queries become slow and expensive.

## Test detections like code

A rule that has never fired is a rule you cannot trust. Keep detections in Git, deploy them through CI, and test them on a schedule in a sandbox account:

```bash
# Generate a benign test event for the "access key created" rule
aws iam create-user --user-name detection-test-user
aws iam create-access-key --user-name detection-test-user
# Clean up after the alert is confirmed
aws iam delete-access-key --user-name detection-test-user \
  --access-key-id "$(aws iam list-access-keys --user-name detection-test-user \
  --query 'AccessKeyMetadata[0].AccessKeyId' --output text)"
aws iam delete-user --user-name detection-test-user
```

GuardDuty can generate sample findings for every finding type, which is useful for testing routing and enrichment end to end. Sample findings are clearly marked, so make sure your routing does not treat them as real.

## Measure noise and tune

Once a month, look at each detection and ask three questions: how often did it fire, how many of those firings led to a real action, and how long did triage take. A detection that fires daily and never leads to action should be tuned, moved down a tier or removed. A detection that has not fired in six months should be tested to confirm it still works.

## Common mistakes

- **Enabling GuardDuty in one region only.** Unused regions are where unexpected activity is easiest to hide.
- **Sending every finding to a shared chat channel.** Chat is a poor queue: no ownership, no state, no history.
- **Broad suppression rules** created during a noisy week and never revisited.
- **Keeping logs in the same account as the workload.** An attacker with admin in that account can delete them.
- **No runbook link in the alert.** If the responder has to search for what to do, the alert is not finished.

## Where to start

- [ ] Confirm an organization trail and organization-wide GuardDuty in every enabled region.
- [ ] Move CloudTrail logs to a separate log archive account with protected storage.
- [ ] Write the "page" tier first: root usage, logging tampering, credential exfiltration findings.
- [ ] Route GuardDuty findings with severity 7 or higher to paging, the rest to a ticket queue.
- [ ] Put every rule and suppression in Git with an owner and a runbook link.
- [ ] Schedule a monthly noise review and a quarterly detection test.

If you want help designing or tuning a detection program for your AWS organization, Avero can help.
