---
title: "ISO/IEC 27001:2022 for Cloud-Native Companies: What Engineers Actually Own"
slug: "iso-27001-2022-for-cloud-native-companies"
date: "2026-09-30"
category: "Compliance"
author: "Avero Engineering"
excerpt: "ISO/IEC 27001:2022 is a management system standard, not a technical checklist, but much of the evidence lives in your cloud accounts and pipelines. How the standard is structured, how the 93 Annex A controls map to a cloud-native stack, and what engineering teams need to own."
tags: ["ISO 27001", "ISMS", "Compliance", "Cloud Security", "Audit Readiness"]
readingTime: "7 min read"
featured: true
---

When a large customer asks for an ISO/IEC 27001 certificate, the request usually lands on an engineering leader's desk with a question attached: "How long will this take?" The honest answer depends less on your firewall rules and more on whether you can show that security is *managed*: risks identified, decisions recorded, controls operating, and the whole thing reviewed and improved over time.

For cloud-native companies this is good news. Infrastructure as code, CI/CD pipelines and cloud audit logs already produce much of the evidence an auditor wants. The work is connecting those artifacts to a coherent management system. This post explains how ISO/IEC 27001:2022 is structured and where engineering fits in.

## What the standard is (and is not)

ISO/IEC 27001 specifies requirements for an **Information Security Management System (ISMS)**: the policies, processes, roles and records an organization uses to manage information security risk. It does not prescribe specific technologies. It does not say "use MFA everywhere" or "encrypt with AES-256". It requires you to assess your risks and select appropriate controls, then prove they work.

Certification is performed by an independent, accredited certification body. Typically there is a Stage 1 audit (documentation and readiness) and a Stage 2 audit (evidence that the ISMS operates in practice), followed by surveillance audits during the certificate's three-year cycle and a recertification audit at the end of it. Consultancies, Avero included, help organizations prepare; they do not issue certificates.

The 2022 revision replaced the 2013 edition, and the transition period for certificates issued against the 2013 version has now ended. If you are starting today, you are implementing 2022.

## The structure: clauses 4 to 10 plus Annex A

The standard has two parts that matter.

### The mandatory clauses

Clauses 4 to 10 contain requirements you must meet in full. No exclusions are allowed here.

- **4 Context of the organization:** internal and external issues, interested parties and their requirements, and the **scope** of the ISMS.
- **5 Leadership:** top management commitment, the information security policy, roles and responsibilities.
- **6 Planning:** the **risk assessment** and **risk treatment** processes, security objectives, and (new in 2022) planning of changes to the ISMS.
- **7 Support:** resources, competence, awareness, communication and documented information.
- **8 Operation:** running the risk assessment and treatment processes and controlling operations.
- **9 Performance evaluation:** monitoring and measurement, **internal audit** and **management review**.
- **10 Improvement:** nonconformities, corrective action and continual improvement.

### Annex A: 93 controls in four themes

Annex A is a reference list of controls. In the 2022 edition it was reorganized from 114 controls across 14 domains into **93 controls grouped into four themes**:

| Theme | Annex A section | Number of controls |
|---|---|---|
| Organizational | 5 | 37 |
| People | 6 | 8 |
| Physical | 7 | 14 |
| Technological | 8 | 34 |

The 2022 edition also introduced **11 new controls**, several of which are directly relevant to cloud-native teams:

- 5.7 Threat intelligence
- 5.23 Information security for use of cloud services
- 5.30 ICT readiness for business continuity
- 7.4 Physical security monitoring
- 8.9 Configuration management
- 8.10 Information deletion
- 8.11 Data masking
- 8.12 Data leakage prevention
- 8.16 Monitoring activities
- 8.23 Web filtering
- 8.28 Secure coding

Detailed implementation guidance for each control sits in the companion standard, ISO/IEC 27002:2022, which also defines attributes (such as control type and cybersecurity concept) that help you filter and map controls.

### The Statement of Applicability

You compare your risk treatment decisions against Annex A and produce a **Statement of Applicability (SoA)**: for every one of the 93 controls, whether it is included, the justification, and whether it is implemented. Excluding a control is allowed if you can justify it. For a fully remote, cloud-hosted company, some physical controls may be largely inherited from the cloud provider and office arrangements, but you still need to explain how.

## Where engineers own the evidence

Most of Annex A theme 8 (Technological), and parts of theme 5, are implemented and evidenced by engineering. Here is how common controls map to a typical cloud-native stack.

| Area | Relevant Annex A controls (examples) | What evidence usually looks like |
|---|---|---|
| Identity and access | 5.15 Access control, 5.16 Identity management, 5.18 Access rights, 8.2 Privileged access rights, 8.5 Secure authentication | SSO with MFA enforced, IAM roles defined in code, quarterly access reviews with recorded outcomes, break-glass procedure |
| Configuration | 8.9 Configuration management | Infrastructure as code in version control, policy-as-code checks, drift detection |
| Change management | 8.32 Change management | Pull requests with required review, protected branches, CI logs linking change to deployment |
| Secure development | 8.25 Secure development life cycle, 8.28 Secure coding, 8.29 Security testing | Coding standards, SAST/dependency scanning in CI, threat models for significant features |
| Vulnerabilities | 8.8 Management of technical vulnerabilities | Image and dependency scanning, patch SLAs by severity, tracked exceptions |
| Logging and monitoring | 8.15 Logging, 8.16 Monitoring activities | Centralized cloud audit logs, retention settings, alerting rules and on-call records |
| Data protection | 8.10 Information deletion, 8.11 Data masking, 8.24 Use of cryptography | Data retention jobs, masked non-production data, KMS key policies and rotation |
| Backup and continuity | 8.13 Information backup, 5.30 ICT readiness for business continuity | Backup configuration, restore test records, DR exercise reports |
| Cloud services | 5.23 Information security for use of cloud services | Cloud provider assessment, shared responsibility mapping, account and organization guardrails |

The common thread: auditors want to see that a control is **designed** (there is a defined rule), **implemented** (the rule is in place) and **operating** (there is evidence it happened throughout the audit period, not just the day before).

## Turning engineering artifacts into evidence

Cloud-native teams have an advantage if they design for evidence from the start.

### Make controls declarative

A policy that says "all storage must be encrypted" is stronger when it is enforced as code. For example, an AWS Service Control Policy that denies disabling default EBS encryption:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyDisableEbsEncryptionByDefault",
      "Effect": "Deny",
      "Action": "ec2:DisableEbsEncryptionByDefault",
      "Resource": "*"
    }
  ]
}
```

The SCP, its commit history and the pull request that introduced it together demonstrate design, implementation and change control.

### Collect evidence continuously

Rather than taking screenshots before the audit, run scheduled jobs that export evidence to a write-protected bucket:

```bash
#!/usr/bin/env bash
set -euo pipefail
DATE=$(date +%F)
OUT="s3://isms-evidence/${DATE}"

# IAM users without MFA (should be empty if SSO is enforced)
aws iam generate-credential-report >/dev/null
sleep 10
aws iam get-credential-report --query Content --output text | base64 -d \
  > /tmp/credential-report.csv
aws s3 cp /tmp/credential-report.csv "${OUT}/iam-credential-report.csv"

# Organisation-wide CloudTrail status
aws cloudtrail describe-trails --output json \
  | aws s3 cp - "${OUT}/cloudtrail-trails.json"
```

Keep it simple and repeatable. The goal is a dated trail that shows controls operating across the whole audit period.

### Link the risk register to real systems

Your risk register should reference actual assets and services, not abstract categories. "Compromise of production AWS credentials" with owners, current controls and treatment decisions is far more useful, and more defensible in an audit, than "cyber attack".

## What engineering does not own (but must support)

Clauses 4 to 10 are owned by leadership and whoever runs the ISMS, but engineering contributes:

- **Risk assessment:** engineers know where the real technical risks are. Their input makes the register credible.
- **Internal audit:** internal auditors need to be objective and impartial, so people generally should not audit their own work. Engineers will be interviewed and asked for evidence.
- **Management review:** metrics such as patch timeliness, incident counts and access review completion feed into it.
- **Awareness and competence:** security training records and role-specific training for engineers are part of clause 7.

## Common mistakes on the road to certification

- **Treating Annex A as the whole standard.** Organizations implement controls but neglect risk assessment, internal audit and management review, which are mandatory and frequently where nonconformities arise.
- **Scope that is too broad or too vague.** Start with a clearly defined scope (for example, the production SaaS platform and the teams that build and run it) and expand later.
- **Policies that describe an ideal, not reality.** If the policy says access is reviewed monthly and you do it quarterly, that is a nonconformity. Write policies you can actually follow.
- **Evidence gathered in a rush before the audit.** A Stage 2 auditor will look for evidence over time.
- **Ignoring suppliers.** Cloud providers and SaaS tools need to be assessed and managed under the supplier controls.

## Where to start

1. Define the ISMS scope in one paragraph and agree on it with leadership.
2. Build an asset inventory from your cloud accounts, code repositories and SaaS tools.
3. Run a first risk assessment workshop with engineering and produce a draft risk register and treatment plan.
4. Draft the Statement of Applicability against the 93 Annex A controls, marking what already exists.
5. Automate evidence collection for identity, change management, logging and backups.
6. Run an internal audit and a management review before booking the certification audit.

ISO/IEC 27001:2022 rewards organizations that make security repeatable. If you would like help with gap assessment, SoA preparation or audit readiness, Avero can guide your team through it; certification itself is carried out by an accredited certification body of your choice.
