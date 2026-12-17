---
title: "Zero Trust Access for Internal Tools: Identity-Aware Proxies, SSO and Device Posture"
slug: "zero-trust-access-for-internal-tools"
date: "2026-10-08"
category: "Cloud Security"
author: "Avero Engineering"
excerpt: "Admin panels, dashboards and internal APIs are often protected by nothing more than a VPN and a shared password. A practical design for putting every internal tool behind an identity-aware proxy, with SSO, group-based policy, device signals and a migration plan that does not stop the business."
tags: ["Zero Trust", "Identity", "SSO", "Access Control", "Cloud Security"]
readingTime: "6 min read"
featured: false
---

Every company accumulates internal tools: the Grafana instance, the feature flag console, the admin panel someone built in a weekend, the Kibana that still has a basic auth password from three years ago. They are rarely exposed on purpose, and they rarely get the same security attention as the product. Yet they often hold more power than the product itself: they can read customer data, change billing, or deploy code.

The traditional answer is to put them on a private network and hand out VPN access. That moves the problem rather than solving it. Once someone is on the VPN, they can usually reach every tool, and the VPN itself becomes a single, high-value credential. Zero trust access changes the question from "is this request coming from inside the network?" to "is this specific user, on this specific device, allowed to use this specific tool right now?"

## The core pattern: an identity-aware proxy

An identity-aware proxy (IAP) sits in front of each internal application. Every request passes through it, and it makes an access decision before the request reaches the app:

1. The user hits `grafana.internal.example.com`.
2. The proxy checks for a valid session. If there is none, it redirects to your identity provider (IdP) using OIDC or SAML.
3. After sign-in, the proxy evaluates a policy: group membership, MFA strength, device signals, time, location.
4. If allowed, the proxy forwards the request and adds a signed identity assertion (usually a JWT in a header) so the app knows who the user is.

The application never needs to be reachable from the internet directly. It only accepts traffic from the proxy, ideally over a private connection or a tunnel.

There are several ways to get this pattern: managed offerings from cloud providers and edge networks, open-source proxies such as oauth2-proxy or Pomerium, and load balancer features such as OIDC authentication on an AWS Application Load Balancer. The right choice depends on where your tools run and how many there are. The design principles below apply to all of them.

## Principle 1: SSO for everything, with groups as the policy unit

Every tool should authenticate through the same IdP. Local accounts, shared admin passwords and per-tool user lists are the first things to remove.

Write policy against **groups**, not individual users. Groups are managed in one place, they follow joiners, movers and leavers automatically, and they make access reviews possible. A typical mapping:

| Tool | Allowed groups | Extra conditions |
| --- | --- | --- |
| Grafana (read) | `eng-all` | MFA |
| Grafana (admin) | `platform-admins` | Phishing-resistant MFA, managed device |
| Billing admin panel | `finance-ops`, `support-leads` | Managed device |
| Feature flags | `eng-all` | MFA, production changes require `release-managers` |

Keep the source of truth for these mappings in Git alongside the proxy configuration, so that changes are reviewed.

## Principle 2: verify the identity at the application, too

A proxy in front of an app is only effective if the app cannot be reached any other way, and if the app verifies that requests really came from the proxy. Two controls make this true:

- **Network restriction.** The app's security group or network policy accepts traffic only from the proxy. No public IP, no wide-open internal ingress.
- **Signed assertion verification.** The app validates the JWT the proxy adds, checking signature, issuer, audience and expiry. Without this, anyone who reaches the app directly can forge a header like `X-User: admin`.

On AWS, an ALB with OIDC authentication forwards the user claims in the `x-amzn-oidc-data` header as a JWT signed by the load balancer. A minimal Terraform listener rule:

```hcl
resource "aws_lb_listener_rule" "grafana" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 10

  condition {
    host_header {
      values = ["grafana.internal.example.com"]
    }
  }

  action {
    type = "authenticate-oidc"
    authenticate_oidc {
      issuer                 = "https://idp.example.com"
      authorization_endpoint = "https://idp.example.com/oauth2/authorize"
      token_endpoint         = "https://idp.example.com/oauth2/token"
      user_info_endpoint     = "https://idp.example.com/oauth2/userinfo"
      client_id              = var.oidc_client_id
      client_secret          = var.oidc_client_secret
      session_timeout        = 28800
      on_unauthenticated_request = "authenticate"
    }
  }

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.grafana.arn
  }
}
```

Note that ALB OIDC authentication alone proves the user signed in; it does not check group membership. Either the application must check the group claim, or you need a proxy that evaluates group policy before forwarding.

## Principle 3: add device signals carefully

Identity tells you who. Device posture tells you whether the machine they are using is one you trust. Common signals:

- The device is enrolled in your MDM and owned by the company.
- Disk encryption is on and the OS is within a supported version range.
- An endpoint security agent is running.
- The device presents a client certificate issued by your internal CA.

Device signals are powerful, but they are also the most common source of lockouts. Roll them out in **audit mode** first: evaluate and log the result, but do not deny. Once the logs show that legitimate users pass, enforce for the most sensitive tools first, then expand.

A policy sketch in the style many proxies use:

```yaml
routes:
  - from: https://billing-admin.internal.example.com
    to: http://billing-admin.svc.cluster.local:8080
    policy:
      - allow:
          and:
            - groups:
                has: finance-ops
            - device:
                is: managed
            - claim/amr:
                has: hwk
    pass_identity_headers: true
```

Treat the field names above as illustrative; every product has its own schema. The structure (group, device, MFA strength) is what matters.

## Principle 4: short sessions and step-up for sensitive actions

Long-lived sessions erode the value of every other control. Set session lifetimes per tool sensitivity: a working day for dashboards, an hour or less for admin panels. For the most sensitive operations, such as exporting customer data or changing production configuration, require a fresh authentication (step-up) with phishing-resistant MFA such as FIDO2 security keys or platform passkeys.

## Principle 5: log every decision

The proxy is now the single point where every access decision is made, which makes it an excellent source of audit evidence. Ship its logs to your SIEM with at least: user, groups, device ID, tool, decision, reason and timestamp. These logs answer the two questions auditors and incident responders ask most often: who accessed this tool, and who tried and was denied.

## What about non-HTTP access?

SSH, database and Kubernetes API access need the same treatment. Options include short-lived SSH certificates issued after SSO, cloud-native session managers (such as AWS Systems Manager Session Manager) that remove the need for open SSH ports, and database access brokered through IAM authentication or a proxy that issues short-lived credentials. The principles do not change: SSO identity, group policy, short-lived credentials, and a log of every session.

## A migration plan that does not stop the business

Moving every tool at once is how zero trust projects stall. A sequence that tends to work:

1. **Inventory.** List every internal tool, where it runs, how it authenticates today and who uses it. DNS records, load balancer listeners and ingress objects are good sources.
2. **Pick the proxy pattern** and stand it up for one low-risk tool, such as a read-only dashboard.
3. **Migrate in waves,** ordered by risk: admin panels and tools with customer data first, once the pattern is proven.
4. **Remove the old path.** A tool is not migrated until its direct access (public IP, VPN route, basic auth) is gone.
5. **Shrink the VPN** to the few use cases that genuinely need network-level access, then review whether those can move too.

## Common mistakes

- **Trusting identity headers without verifying a signature.** If the app reads `X-Email` blindly, anyone who reaches it directly is anyone they want to be.
- **Leaving the old access path open** "just in case". It will become the path attackers use.
- **Policy by individual user.** It does not survive the first reorganization.
- **Enforcing device posture on day one.** Run it in audit mode first.
- **Forgetting service-to-service access.** Scripts and CI jobs that call internal tools need workload identity, not a shared human account.

## Where to start

- [ ] Build an inventory of internal tools and how each authenticates today.
- [ ] Choose one proxy pattern and put a single low-risk tool behind it.
- [ ] Define group-based access for your five most sensitive tools.
- [ ] Ensure each app accepts traffic only from the proxy and verifies the signed assertion.
- [ ] Enable device posture in audit mode, then enforce for admin tools.
- [ ] Ship proxy decision logs to your SIEM.

If you want help designing or rolling out zero trust access for your internal tools, Avero can help.
