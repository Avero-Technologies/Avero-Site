---
title: "PCI DSS v4.0.1 for Engineering Teams: Shrink the Scope First, Then Secure What Is Left"
slug: "pci-dss-4-for-engineering-teams"
date: "2026-10-28"
category: "Compliance"
author: "Avero Engineering"
excerpt: "The most effective PCI DSS work an engineering team can do is reduce how much of the platform touches cardholder data. A practical look at scoping, segmentation and the v4.x changes that affect engineers most."
tags: ["PCI DSS", "Compliance", "Network Segmentation", "Payments", "Cloud Security"]
readingTime: "7 min read"
featured: false
---

PCI DSS has a reputation for being a paperwork exercise. For engineering teams it is something more concrete: every system that stores, processes or transmits cardholder data, and every system that can affect the security of those systems, inherits a long list of requirements. The single biggest lever you have is not how well you implement those requirements. It is **how few systems they apply to**.

This post is written for engineers and engineering leaders who need to understand PCI DSS v4.0.1 well enough to design for it. It is not a substitute for the standard itself or for your Qualified Security Assessor (QSA) or acquirer, who make the final call on scope and compliance.

## A quick orientation

The PCI Data Security Standard is maintained by the PCI Security Standards Council. Version 4.0 was published in 2022 and replaced v3.2.1, which was retired in 2024. Version 4.0.1, published in mid-2024, is a limited revision that clarifies and corrects v4.0 without adding new requirements, and it is the version currently in use. Many requirements introduced in v4.0 were marked as best practices until 31 March 2025; after that date they became mandatory.

The standard is organized into 12 principal requirements, grouped under six goals: build and maintain a secure network, protect account data, maintain a vulnerability management program, implement strong access control, regularly monitor and test networks, and maintain an information security policy.

How you validate depends on whether you are a merchant or a service provider and on your transaction volume and payment channels. Options range from a Self-Assessment Questionnaire (SAQ) to a Report on Compliance (ROC) by a QSA. Your acquirer or the card brands define which applies.

## Scope: the decision that drives everything

The **cardholder data environment (CDE)** consists of the people, processes and technology that store, process or transmit cardholder data or sensitive authentication data. But scope is wider than the CDE. It also includes:

- Systems **connected to** the CDE (for example, a jump host or a shared monitoring server with network access into it).
- Systems that **can impact the security** of the CDE (for example, the identity provider that controls admin access, the CI/CD system that deploys to it, or the logging pipeline that receives its audit logs).

Engineers often underestimate the second category. If your build pipeline can push code to the payment service, the pipeline is in scope. If your SSO provider authenticates administrators of CDE systems, its configuration matters.

v4.0 made scoping an explicit, recurring obligation: requirement 12.5.2 expects the entity to document and confirm PCI DSS scope at least once every 12 months and upon significant change to the in-scope environment, with service providers expected to do it more frequently.

## Scope reduction strategies

### Don't touch the card data at all

The most powerful option is to never let primary account numbers (PANs) reach your systems. Approaches include:

- **Hosted payment pages** where the customer is redirected to the payment provider.
- **Embedded payment fields (iframes)** served directly by the provider, so card data goes from the browser to the provider without passing through your servers.
- **Tokenization** by the payment provider, so your systems only store tokens that cannot be used to recover the PAN.

These designs can dramatically reduce your validation burden, but they do not reduce it to zero. The web page that loads the payment form can still be attacked to skim card data, which is precisely what the payment page script requirements in v4.0 address. Note that the PCI SSC has revised SAQ A eligibility and requirements since v4.0 was published; check the current version of the SAQ that applies to you rather than relying on older guidance.

### Isolate what must remain

If you must handle PANs (for example, you are a payment service provider or process card-present transactions), isolate those components:

- Dedicated cloud accounts or subscriptions for the CDE, separate from general workloads.
- Dedicated Kubernetes clusters rather than namespaces in a shared cluster, where practical. Shared control planes, nodes and admin access make scoping arguments harder.
- Minimal, well-defined interfaces between the CDE and everything else.

### Don't store what you don't need

Sensitive authentication data (full track data, card verification codes, PINs and PIN blocks) must not be stored after authorization. For PAN, keep retention as short as business and legal requirements allow, and render stored PAN unreadable (requirement 3 covers acceptable methods such as strong cryptography, truncation and tokenization).

## Segmentation that will survive an assessment

Network segmentation is not strictly required by PCI DSS, but without it your entire network can be in scope. Segmentation must isolate the CDE from out-of-scope systems in a way that is **tested**. Penetration testing must verify that segmentation controls are effective: at least every 12 months and after changes to segmentation controls for merchants, and more frequently (every six months) for service providers.

In the cloud, segmentation is built from accounts, VPCs, security groups, network ACLs and, inside Kubernetes, network policies. Deny by default and allow explicitly.

```hcl
resource "aws_security_group" "payment_api" {
  name        = "cde-payment-api"
  description = "Payment API in CDE"
  vpc_id      = aws_vpc.cde.id
}

resource "aws_vpc_security_group_ingress_rule" "from_edge" {
  security_group_id            = aws_security_group.payment_api.id
  referenced_security_group_id = aws_security_group.cde_ingress_lb.id
  ip_protocol                  = "tcp"
  from_port                    = 8443
  to_port                      = 8443
  description                  = "Only from the CDE load balancer"
}

resource "aws_vpc_security_group_egress_rule" "to_tokenisation" {
  security_group_id = aws_security_group.payment_api.id
  prefix_list_id    = aws_ec2_managed_prefix_list.payment_processor.id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  description       = "Outbound to payment processor endpoints only"
}
```

Inside a CDE Kubernetes cluster, start from a default-deny policy:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: payments
spec:
  podSelector: {}
  policyTypes: ["Ingress", "Egress"]
```

Then add narrow allow policies per workload, including DNS egress. Make sure your CNI actually enforces network policies; not every networking plugin does.

Between assessments, run your own checks from outside the CDE to make sure nothing is reachable that should not be:

```bash
# Run from an out-of-scope network segment; expect every port to be filtered/closed
nmap -Pn -p- --open -oG segmentation-check.txt 10.40.0.0/22
if grep -q "/open/" segmentation-check.txt; then
  echo "UNEXPECTED OPEN PORTS - investigate before the next change window"
  exit 1
fi
echo "No open ports found"
```

This does not replace the formal segmentation penetration test, but it catches regressions early.

## v4.x changes that matter most to engineers

v4.0 brought many changes. At a high level, these are the ones that most often land on engineering backlogs:

- **Customized approach.** Alongside the traditional "defined approach", entities can meet a requirement's stated objective with their own control design, supported by a targeted risk analysis and assessor validation. It offers flexibility but needs mature documentation.
- **Targeted risk analyses.** Several requirements now let you set the frequency of an activity (for example, certain periodic reviews) based on a documented targeted risk analysis rather than a fixed interval.
- **Multi-factor authentication for all access into the CDE.** MFA is now required for all non-console access into the CDE, not only remote access from outside the network, and v4.0 adds requirements on how MFA systems must be configured.
- **Stronger passwords.** Where passwords are used, the minimum length increased to 12 characters (with an allowance for systems that cannot support it).
- **Authenticated internal vulnerability scanning.** Internal scans must be performed with authenticated access where the system supports it.
- **Payment page scripts.** Scripts executed in the consumer's browser on payment pages must be inventoried, authorized and have their integrity assured, and there must be a mechanism to detect unauthorized changes to payment page content and security-relevant HTTP headers.
- **Anti-phishing.** Mechanisms to detect and protect personnel against phishing attacks.
- **Automated log review.** Automated mechanisms are expected for audit log reviews, reflecting that manual daily review does not scale.
- **Inventories.** Requirements to maintain inventories of bespoke and custom software, and of trusted keys and certificates used to protect PAN in transit.

For the payment page script requirements, a strict Content Security Policy is a common building block, combined with Subresource Integrity for static third-party scripts and monitoring for changes:

```text
Content-Security-Policy: default-src 'self';
  script-src 'self' https://js.payment-provider.example;
  frame-src https://checkout.payment-provider.example;
  connect-src 'self' https://api.payment-provider.example;
  report-to csp-endpoint
```

CSP alone is not necessarily sufficient to meet the requirements; treat it as one control in a documented approach that your assessor reviews.

## Common mistakes

- **Assuming "we use a payment provider" means out of scope.** Your payment page, the systems that serve it and your administrative access still matter.
- **Shared tooling with no segmentation story.** A single CI runner fleet, monitoring stack or bastion that reaches both CDE and non-CDE systems pulls them into scope.
- **Card data in logs.** Debug logs, error traces and analytics events are classic places for PAN to appear unexpectedly. Add detection, and have a defined response when PAN is found where it should not be.
- **Segmentation that exists on diagrams only.** If it has not been tested, it does not count.
- **Treating compliance as an annual project.** v4.0 places more emphasis on continuous operation of controls and recurring scope confirmation.

## Where to start

1. Draw a data flow diagram of every path cardholder data takes, from the browser or terminal to the processor.
2. Identify everything connected to or able to affect those systems, including CI/CD, identity and logging.
3. Look for scope reduction: can you move to provider-hosted fields or tokenization, or retire stored PAN?
4. Isolate what remains into dedicated accounts and networks with default-deny rules, and test segmentation.
5. Work through the v4.x requirements above with your QSA or acquirer's guidance, starting with MFA, payment page scripts and authenticated scanning.

Shrinking scope is engineering work that pays back every year. If you want help designing a smaller, defensible CDE or preparing for your assessment, Avero can support your team; formal validation remains with your QSA or through the SAQ your acquirer requires.
