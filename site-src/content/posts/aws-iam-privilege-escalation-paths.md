---
title: "AWS IAM Privilege Escalation Paths: How to Find and Close Them"
slug: "aws-iam-privilege-escalation-paths"
date: "2026-08-25"
category: "Cloud Security"
author: "Avero Engineering"
excerpt: "An identity without AdministratorAccess can still become an administrator. A field guide to the most common IAM escalation paths, how to detect them in CloudTrail, and the guardrails that close them."
tags: ["AWS", "IAM", "Privilege Escalation", "CloudTrail", "Detection Engineering"]
readingTime: "6 min read"
featured: false
---

When teams audit AWS permissions, they usually look for `AdministratorAccess` and `"Action": "*"`. Those are worth finding, but they are rarely the interesting problem. The interesting problem is the role that looks scoped, a developer role or a CI role, that holds one or two IAM actions which let it **grant itself** more.

In IAM, the question is never "what can this principal do?" It is "what can this principal **become**?" This post walks through the escalation paths we see most often, groups them by technique, and shows how to detect and prevent each.

## The three families of escalation

Almost every known IAM escalation path falls into one of three families:

1. **Modify your own permissions** directly, by editing policies attached to you.
2. **Act as a more powerful principal**, by assuming a role, passing a role to a service, or obtaining another user's credentials.
3. **Change code or configuration that already runs as a more powerful principal**, such as Lambda functions, EC2 user data, or CloudFormation stacks.

Keeping these families in mind is more durable than memorizing a list, because new services keep adding new variants of the same three ideas.

## Family 1: Modifying your own permissions

These actions let a principal edit the policies that govern it.

- `iam:CreatePolicyVersion` with `--set-as-default` on a customer-managed policy attached to you: you rewrite the policy to `"Action": "*"`.
- `iam:SetDefaultPolicyVersion`: if an older, broader version of the policy exists, you switch back to it.
- `iam:AttachUserPolicy`, `iam:AttachRolePolicy`, `iam:AttachGroupPolicy`: you attach `AdministratorAccess` to yourself or a group you belong to.
- `iam:PutUserPolicy`, `iam:PutRolePolicy`, `iam:PutGroupPolicy`: you add an inline policy granting anything.
- `iam:AddUserToGroup`: you join a more privileged group.
- `iam:UpdateAssumeRolePolicy`: you edit a powerful role's trust policy so that you can assume it.

Example of the simplest one:

```bash
aws iam create-policy-version \
  --policy-arn arn:aws:iam::111122223333:policy/dev-tools \
  --policy-document file://admin.json \
  --set-as-default
```

Any principal with these actions on resources that affect itself should be treated as an administrator.

## Family 2: Acting as a more powerful principal

### Passing a role to a service

`iam:PassRole` is the most misunderstood IAM permission. It allows a principal to hand a role to an AWS service, which then acts with that role's permissions. Combined with the ability to create compute, it becomes "run code as that role".

Common combinations:

- `iam:PassRole` + `ec2:RunInstances`: launch an instance with a privileged instance profile, then read its credentials from the instance metadata service.
- `iam:PassRole` + `lambda:CreateFunction` + `lambda:InvokeFunction` (or an event source mapping): create a function that runs as the privileged role.
- `iam:PassRole` + `cloudformation:CreateStack`: the stack runs with the passed role and can create anything that role can.
- `iam:PassRole` + `glue:CreateDevEndpoint`, `ecs:RunTask`, `sagemaker:CreateNotebookInstance`, `codebuild:CreateProject`, and similar compute services follow the same pattern.

The fix is to always scope `PassRole` by resource and, where possible, by the service it may be passed to:

```json
{
  "Effect": "Allow",
  "Action": "iam:PassRole",
  "Resource": "arn:aws:iam::111122223333:role/app/lambda-*",
  "Condition": {
    "StringEquals": { "iam:PassedToService": "lambda.amazonaws.com" }
  }
}
```

`"Action": "iam:PassRole", "Resource": "*"` is one of the highest-risk lines you can find in a policy review.

### Obtaining other credentials

- `iam:CreateAccessKey` on another user: mint keys for an administrator.
- `iam:CreateLoginProfile` or `iam:UpdateLoginProfile`: set a console password for a user who has none, or reset one.
- `sts:AssumeRole` against roles whose trust policy is too broad, for example trusting the whole account root (`arn:aws:iam::111122223333:root`) without conditions, which delegates the decision to identity policies in that account.
- `ssm:StartSession` or `ssm:SendCommand` on instances with privileged instance profiles: run commands on the instance and use its role.

## Family 3: Hijacking things that already run privileged

These paths do not touch IAM at all, which is why they are often missed.

- `lambda:UpdateFunctionCode` on a function whose execution role is privileged: replace the code, invoke it, done.
- `lambda:UpdateFunctionConfiguration`: attach a malicious layer or change environment variables.
- `ec2:ModifyInstanceAttribute` to change user data on a stopped instance, which runs on next start.
- `cloudformation:UpdateStack` on a stack that was created with a privileged service role.
- `codebuild:StartBuild` with a buildspec override on a project whose service role is privileged.
- Write access to the source repository, S3 artifact bucket, or container registry that a privileged pipeline deploys from.

This family is why "who can modify what runs as admin" matters as much as "who is admin".

## Finding escalation paths in your accounts

Manual review does not scale past a handful of roles. Use tools that model these relationships:

- **IAM Access Analyzer** for external access findings, unused access findings, and policy validation.
- **PMapper (Principal Mapper)** builds a graph of which principals can reach which others and flags paths to admin.
- **Cloudsplaining** scans account authorization details and reports privilege escalation, data exfiltration, and resource exposure risks.
- **Pacu** includes modules that enumerate escalation methods for a given set of credentials, useful in authorized testing.

A quick start with PMapper:

```bash
pmapper --profile audit graph create
pmapper --profile audit analysis --output-type text
pmapper --profile audit query "who can do iam:PutRolePolicy with *"
```

Run these against a read-only audit role, and run them regularly, not once.

## Detecting escalation in CloudTrail

Prevention will never be perfect, so watch the IAM write API. Management events are recorded by CloudTrail; ensure you have an organization trail covering all regions. IAM is a global service whose events are delivered to `us-east-1`.

High-signal events to alert on:

- `CreatePolicyVersion`, `SetDefaultPolicyVersion`
- `AttachUserPolicy`, `AttachRolePolicy`, `AttachGroupPolicy`, `PutUserPolicy`, `PutRolePolicy`, `PutGroupPolicy`
- `AddUserToGroup`, `UpdateAssumeRolePolicy`
- `CreateAccessKey`, `CreateLoginProfile`, `UpdateLoginProfile`
- `UpdateFunctionCode20150331v2` and `UpdateFunctionConfiguration20150331v2` (the CloudTrail event names for Lambda updates)

An EventBridge rule for IAM policy changes:

```json
{
  "source": ["aws.iam"],
  "detail-type": ["AWS API Call via CloudTrail"],
  "detail": {
    "eventName": [
      "CreatePolicyVersion", "SetDefaultPolicyVersion",
      "AttachUserPolicy", "AttachRolePolicy", "AttachGroupPolicy",
      "PutUserPolicy", "PutRolePolicy", "PutGroupPolicy",
      "AddUserToGroup", "UpdateAssumeRolePolicy",
      "CreateAccessKey", "CreateLoginProfile", "UpdateLoginProfile"
    ]
  }
}
```

The key to making this useful is **context**. An `AttachRolePolicy` from your Terraform pipeline role is expected. The same event from a human SSO session, or from a role that does not normally call IAM, deserves a page. Enrich alerts with the `userIdentity.arn`, source IP, and whether the principal is on an allow-list of infrastructure automation roles. Amazon GuardDuty also produces findings for some anomalous IAM behavior and is worth enabling as a baseline.

## Closing the paths: guardrails that scale

### Remove IAM write from humans and most roles

In a mature setup, IAM changes flow only through infrastructure-as-code pipelines. Humans get read-only IAM in production and break-glass for emergencies.

### Use permissions boundaries for delegated IAM

If teams must create roles (for example, for their own Lambda functions), require a permissions boundary on every role they create. This caps the maximum permissions regardless of what policies are attached:

```json
{
  "Effect": "Allow",
  "Action": ["iam:CreateRole", "iam:AttachRolePolicy", "iam:PutRolePolicy"],
  "Resource": "arn:aws:iam::111122223333:role/team-a/*",
  "Condition": {
    "StringEquals": {
      "iam:PermissionsBoundary": "arn:aws:iam::111122223333:policy/team-a-boundary"
    }
  }
}
```

Also deny the delegated principal the ability to modify or delete the boundary policy itself, or the boundary can be removed.

### Use SCPs for organization-wide denies

Service control policies in AWS Organizations set a maximum for every principal in member accounts (they do not apply to the management account). Useful denies include blocking changes to your security tooling roles, blocking `iam:CreateUser` and `iam:CreateAccessKey` where you use SSO exclusively, and protecting CloudTrail and GuardDuty from being disabled.

### Prefer SSO and roles over IAM users

IAM users with long-lived keys are both an escalation target and a leak risk. Use IAM Identity Center for humans and roles for workloads, and alert on any new IAM user creation.

### Enforce IMDSv2

Requiring IMDSv2 on EC2 instances reduces the risk of credential theft via server-side request forgery, which is a common way attackers reach instance role credentials in the first place.

## Common mistakes

- Reviewing only attached managed policies and ignoring inline policies and group memberships.
- Scoping `iam:PassRole` by action but not by resource.
- Trusting the account root in role trust policies without conditions such as `aws:PrincipalArn` or `aws:PrincipalTag`.
- Forgetting that write access to a deployment pipeline is write access to whatever it deploys as.
- Alerting on every IAM change, including automation, until the alert is muted.

## Where to start

- [ ] Run PMapper or Cloudsplaining across all accounts and list every non-admin principal with a path to admin.
- [ ] Find every `iam:PassRole` on `*` and scope it by resource and `iam:PassedToService`.
- [ ] Move IAM changes into IaC pipelines and remove IAM write from human roles.
- [ ] Require permissions boundaries for any delegated role creation.
- [ ] Add SCPs that protect security tooling, CloudTrail, and boundary policies.
- [ ] Alert on IAM write events from unexpected principals, with automation roles allow-listed.
- [ ] Enforce IMDSv2 across EC2.

If you want an independent review of escalation paths across your AWS organization, Avero can help.
