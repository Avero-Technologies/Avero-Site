---
title: "HIPAA Security Rule Technical Safeguards on AWS: A Practical Mapping"
slug: "hipaa-security-rule-technical-safeguards-on-aws"
date: "2026-12-02"
category: "Compliance"
author: "Avero Engineering"
excerpt: "The HIPAA Security Rule's technical safeguards cover access control, audit controls, integrity, authentication and transmission security. How each one maps to AWS services and configuration, what the shared responsibility model leaves to you, and why there is no such thing as HIPAA certification."
tags: ["HIPAA", "AWS", "Healthcare", "Compliance", "Encryption"]
readingTime: "6 min read"
featured: false
---

Health technology teams building on AWS often hear two reassuring phrases: "AWS is HIPAA compliant" and "we just need to get HIPAA certified". Both are misleading. AWS offers a Business Associate Addendum (BAA) and a list of HIPAA eligible services, which makes it *possible* to build a compliant system. Whether your system protects electronic protected health information (ePHI) appropriately depends on how you configure and operate it.

And there is no official HIPAA certification. The U.S. Department of Health and Human Services (HHS) does not certify organizations, products or cloud platforms as HIPAA compliant. Third-party assessments and attestations exist and can be useful evidence, but none of them is a government certification. Compliance is an ongoing obligation, demonstrated by your risk analysis, your safeguards and your documentation.

This post focuses on the technical safeguards in the Security Rule (45 CFR 164.312) and how they map to AWS in practice. The administrative and physical safeguards matter just as much, and the risk analysis required by the administrative safeguards should drive every decision below.

## Required and addressable specifications

The Security Rule labels each implementation specification as either **required** or **addressable**. Addressable does not mean optional. It means you must assess whether the specification is reasonable and appropriate for your environment, implement it if so, and if not, document why and implement an equivalent alternative where reasonable. In a modern cloud environment, most addressable specifications, encryption in particular, are reasonable to implement.

HHS has also proposed updates to the Security Rule that would change some of these details. Check the current status of the rule before relying on any summary, including this one.

## Before anything: the BAA and eligible services

- **Accept the AWS BAA** for every account that stores, processes or transmits ePHI. In AWS Organizations, it can be accepted at the organization level through AWS Artifact.
- **Use only HIPAA eligible services** for ePHI. AWS publishes the list, and it changes over time. A service not on the list should never touch ePHI, even indirectly through logs or error messages.
- **Isolate ePHI workloads** in dedicated accounts. It keeps the scope smaller and makes controls easier to enforce with service control policies.

A service control policy that restricts ePHI accounts to an approved set of services, as a starting point:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowOnlyApprovedServices",
      "Effect": "Deny",
      "NotAction": [
        "s3:*", "kms:*", "rds:*", "ec2:*", "ecs:*", "ecr:*",
        "logs:*", "cloudtrail:*", "cloudwatch:*", "iam:*", "sts:*",
        "secretsmanager:*", "elasticloadbalancing:*", "config:*",
        "guardduty:*", "securityhub:*"
      ],
      "Resource": "*"
    }
  ]
}
```

Tailor the list to your architecture and confirm each service against the current eligible list.

## Access control (164.312(a))

The standard requires technical policies and procedures that allow access to ePHI only to authorized people and software. Its implementation specifications:

- **Unique user identification (required).** Every human gets their own identity. On AWS, that means IAM Identity Center (or federation from your IdP) with no shared IAM users and no use of the root user for daily work. Applications also need unique identities: separate IAM roles per service, and per-user accounts in your application, with no shared logins for clinical or support staff.
- **Emergency access procedure (required).** A documented break-glass process for getting access when normal paths fail. Typically a small number of tightly protected emergency roles or credentials, hardware MFA, alerting on every use, and a review after each use.
- **Automatic logoff (addressable).** Session timeouts in your application and short session durations for console and CLI access. IAM Identity Center permission sets support configurable session durations.
- **Encryption and decryption (addressable).** Encrypt ePHI at rest with KMS: S3 default encryption with SSE-KMS, encrypted EBS volumes (enable EBS encryption by default per region), encrypted RDS and Aurora storage, and encrypted backups. Use customer managed keys where you need control over key policies and separation of duties.

A Terraform example enforcing encryption by default:

```hcl
resource "aws_ebs_encryption_by_default" "this" {
  enabled = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "phi" {
  bucket = aws_s3_bucket.phi.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.phi.arn
    }
    bucket_key_enabled = true
  }
}
```

Least privilege matters as much as encryption. KMS key policies should grant decrypt only to the roles that genuinely need ePHI, which gives you a second, independent access control layer on top of IAM.

## Audit controls (164.312(b))

The standard requires mechanisms that record and examine activity in systems containing ePHI. It is a required standard with no separate implementation specifications.

On AWS, that means at least:

- **CloudTrail** organization trail for management events, plus **S3 data events** for buckets holding ePHI, so object reads and writes are recorded.
- **Database audit logging,** for example the pgAudit extension on RDS for PostgreSQL, or database activity streams on supported Aurora engines, sent to CloudWatch Logs or a SIEM.
- **Application audit logs** recording which user viewed or changed which patient record. Infrastructure logs show that a role read an object; only the application knows which clinician looked at which patient.
- **Protected, centralized storage** for logs in a separate account, with retention aligned to your documentation retention policy.

Recording is half the standard. "Examine" means someone reviews the logs: automated alerts for unusual access patterns, plus periodic review of access to ePHI.

An example application audit event worth emitting:

```json
{
  "timestamp": "2026-12-01T14:03:22Z",
  "actor": {"user_id": "u_4821", "role": "clinician"},
  "action": "patient_record.view",
  "resource": {"type": "patient", "id": "p_99812"},
  "source_ip": "203.0.113.24",
  "outcome": "success",
  "request_id": "req_7f3a"
}
```

Do not put ePHI itself in log messages. Reference records by identifier.

## Integrity (164.312(c))

The standard requires protecting ePHI from improper alteration or destruction. Its implementation specification, **mechanism to authenticate ePHI** (addressable), asks for a way to confirm data has not been altered without authorization.

On AWS:

- **S3 Versioning** and, where appropriate, **S3 Object Lock** to protect against accidental or malicious overwrite and deletion.
- **AWS Backup** with backup vault policies or vault lock to keep backups immutable, and regular restore tests.
- **Database constraints and application-level checks,** plus audit trails of changes to clinical records.
- **CloudTrail log file validation** to detect tampering with the audit trail itself.

## Person or entity authentication (164.312(d))

The standard requires verifying that a person or entity seeking access to ePHI is who they claim to be. It is required.

- **MFA for all human access** to AWS and to any application that exposes ePHI, preferably phishing-resistant methods for administrators.
- **Workload identity** for services: IAM roles for EC2, ECS task roles and IRSA or EKS Pod Identity, rather than long-lived access keys.
- **Strong authentication for integrations,** such as mutual TLS or signed requests for partner systems exchanging ePHI.

## Transmission security (164.312(e))

The standard requires guarding against unauthorized access to ePHI transmitted over networks. Its implementation specifications, **integrity controls** and **encryption**, are both addressable, and encryption in transit is reasonable in essentially every modern architecture.

- **TLS everywhere:** at load balancers with a modern TLS security policy, between services, and to databases. RDS for PostgreSQL supports forcing SSL with the `rds.force_ssl` parameter.
- **Deny non-TLS access** to S3 buckets holding ePHI:

```json
{
  "Sid": "DenyInsecureTransport",
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": [
    "arn:aws:s3:::example-phi-bucket",
    "arn:aws:s3:::example-phi-bucket/*"
  ],
  "Condition": {"Bool": {"aws:SecureTransport": "false"}}
}
```

- **Private connectivity** with VPC endpoints for AWS services, and VPN or private links for partner connections.

## Common mistakes

- **Saying "we are HIPAA certified."** There is no such certification. Describe your safeguards and any third-party assessments accurately.
- **Using a non-eligible service** for something that touches ePHI, such as a logging or analytics tool that receives raw request bodies.
- **Treating addressable as optional** without a documented risk-based decision.
- **Only infrastructure logs,** with no application-level record of who viewed which patient.
- **ePHI in logs, tickets or error trackers** outside the controlled environment.

## Where to start

- [ ] Complete or refresh your HIPAA risk analysis.
- [ ] Accept the AWS BAA and isolate ePHI workloads in dedicated accounts.
- [ ] Restrict those accounts to HIPAA eligible services with an SCP.
- [ ] Enforce encryption at rest and in transit by default.
- [ ] Enable CloudTrail data events and application audit logging, with regular review.
- [ ] Document every addressable specification decision.

Avero does not certify HIPAA compliance, since no such certification exists, but if you want help mapping and implementing the technical safeguards on AWS, Avero can help.
