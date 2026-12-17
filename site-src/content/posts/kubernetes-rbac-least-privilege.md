---
title: "Kubernetes RBAC: Getting to Least Privilege Without Breaking Deploys"
slug: "kubernetes-rbac-least-privilege"
date: "2026-06-09"
category: "Kubernetes"
author: "Avero Engineering"
excerpt: "Most clusters drift toward cluster-admin because tightening RBAC feels risky. Here is a staged, evidence-driven way to cut permissions down to what workloads and people actually use, without a 2 a.m. rollback."
tags: ["Kubernetes", "RBAC", "Least Privilege", "Platform Security"]
readingTime: "7 min read"
featured: false
---

Almost every Kubernetes cluster we review has the same shape. A handful of `ClusterRoleBindings` grant `cluster-admin` to a CI service account, an "ops" group, and a Helm chart that asked for it three years ago. Nobody remembers why. Nobody wants to touch it, because the last time someone tightened a role, a deploy pipeline failed on a Friday.

That fear is reasonable. RBAC failures are loud and immediate, while over-permissioning is silent until it is not. The way out is to stop treating least privilege as a one-shot cleanup and treat it as a measured migration: inventory, observe, shrink, enforce.

## How Kubernetes RBAC actually evaluates a request

A quick refresher, because several common mistakes come from misunderstanding the model.

- RBAC is **purely additive**. There are no deny rules. If any binding grants a verb on a resource, the request is allowed.
- A `Role` is namespaced; a `ClusterRole` is cluster-wide in definition but can be bound into a single namespace with a `RoleBinding`.
- Subjects are users, groups, or service accounts. Users and groups come from your authenticator (OIDC, cloud IAM mapping, client certificates); Kubernetes does not store them.
- Permissions are expressed as `apiGroups` + `resources` (including subresources like `pods/exec`) + `verbs`.

Because there is no deny, you cannot "carve out" an exception from a broad grant. You can only replace the broad grant with narrower ones. That is the core of the work.

## Step 1: Inventory who can do what

Start by listing every binding that references a powerful role.

```bash
# Every subject bound to cluster-admin, cluster-wide
kubectl get clusterrolebindings -o json | jq -r '
  .items[] | select(.roleRef.name=="cluster-admin") |
  .metadata.name as $b | (.subjects // [])[] |
  "\($b)\t\(.kind)\t\(.namespace // "-")\t\(.name)"'
```

Then ask more targeted questions with `kubectl auth can-i`, impersonating subjects:

```bash
kubectl auth can-i --list --as=system:serviceaccount:ci:deployer
kubectl auth can-i create pods/exec -n payments --as=jane@example.com
kubectl auth can-i '*' '*' --as-group=platform-oncall --as=probe
```

Tools such as `rbac-tool`, `rakkess`, or `kubectl-who-can` make this faster across many namespaces. Export the result to a file and keep it: it is your baseline and later your evidence for auditors.

### The permissions that matter most

Not every grant is equally dangerous. Prioritize subjects that hold any of these:

- `*` on `*` (effectively admin)
- `create` on `pods` or any workload controller in a namespace with privileged service accounts, since creating a pod lets you mount any service account token in that namespace
- `pods/exec`, `pods/attach`, `pods/portforward`
- `get`/`list`/`watch` on `secrets` (note that `list` returns secret contents, not just names)
- `escalate` or `bind` on roles, and `impersonate` on users, groups, or service accounts
- `create` on `serviceaccounts/token`
- `update`/`patch` on `nodes`, `validatingwebhookconfigurations`, or `mutatingwebhookconfigurations`
- `approve` on `certificatesigningrequests`

Several of these are indirect escalation paths. A subject that can create pods in a namespace can usually act as any service account in that namespace. A subject with `bind` can grant itself a role it does not hold. Treat them as equivalent to the most privileged identity they can reach.

## Step 2: Observe what is actually used

Static analysis tells you what is granted. It does not tell you what is needed. For that you need the API server audit log.

A minimal audit policy that records who did what, without logging request bodies for secrets:

```yaml
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages: ["RequestReceived"]
rules:
  - level: Metadata
    resources:
      - group: ""
        resources: ["secrets", "configmaps"]
  - level: None
    users: ["system:kube-proxy"]
  - level: None
    nonResourceURLs: ["/healthz*", "/readyz*", "/livez*", "/version"]
  - level: Metadata
```

On managed services you enable this through the provider instead (EKS control plane logging, GKE Cloud Audit Logs, AKS diagnostic settings). Ship the events somewhere you can query.

Collect at least two to four weeks so you capture release cycles, cron jobs, and month-end tasks. Then aggregate per subject:

```bash
jq -r 'select(.user.username=="system:serviceaccount:ci:deployer") |
  [.verb, (.objectRef.apiGroup // "core"), .objectRef.resource,
   (.objectRef.subresource // ""), (.objectRef.namespace // "*")] | @tsv' audit.log \
  | sort | uniq -c | sort -rn
```

Tools like `audit2rbac` can generate a starting `Role` directly from audit events. Treat the output as a draft, not a final answer: it will faithfully include anything the subject happened to do, including mistakes.

## Step 3: Design roles around jobs, not people

Least privilege is easier to maintain when roles map to stable jobs.

### For humans

A pattern that works well in practice:

- **Read-only viewer** (cluster-wide, excluding secrets). The built-in `view` role already excludes secrets and is a good base.
- **Namespace developer**: `edit`-like rights in their team's namespaces, often without `pods/exec` in production.
- **On-call responder**: viewer everywhere plus `pods/exec`, `delete pods`, and `scale` in production, granted through a group that is only populated during on-call or via just-in-time access.
- **Platform admin**: `cluster-admin`, held by very few people, with break-glass access logged and reviewed.

Bind groups, never individual users. Group membership then lives in your identity provider, where joiners, movers, and leavers are already handled.

### For CI/CD

The CI service account is the most common over-privileged identity. A deploy pipeline usually needs to manage a known set of resource kinds in a known set of namespaces:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: deployer
  namespace: payments
rules:
  - apiGroups: ["apps"]
    resources: ["deployments", "statefulsets"]
    verbs: ["get", "list", "watch", "create", "update", "patch"]
  - apiGroups: [""]
    resources: ["services", "configmaps"]
    verbs: ["get", "list", "watch", "create", "update", "patch"]
  - apiGroups: ["networking.k8s.io"]
    resources: ["ingresses"]
    verbs: ["get", "list", "watch", "create", "update", "patch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: ci-deployer
  namespace: payments
subjects:
  - kind: ServiceAccount
    name: deployer
    namespace: ci
roleRef:
  kind: Role
  name: deployer
  apiGroup: rbac.authorization.k8s.io
```

Notice what is missing: `delete`, `secrets`, `pods/exec`, and anything cluster-scoped. If the pipeline must manage secrets, consider having it sync from an external secret store instead of writing them directly. If you use GitOps (Argo CD or Flux), the reconciler holds these rights and CI does not need cluster credentials at all, which is a larger and better simplification.

### For workloads

Most application pods need no Kubernetes API access. Make that the default:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: payments-api
  namespace: payments
automountServiceAccountToken: false
```

Only enable token mounting for workloads that genuinely call the API (operators, controllers, some service meshes), and give each its own service account. Using the `default` service account for everything means any permission granted to one workload is granted to all.

## Step 4: Roll out without breaking anything

This is where most efforts fail. A safe sequence:

1. **Create the new narrow roles alongside the old broad ones.** Because RBAC is additive, adding roles changes nothing.
2. **Shadow test.** Run `kubectl auth can-i` for every action seen in the audit log against a test subject that holds only the new role. Script it so it runs in CI.
3. **Switch one subject at a time.** Move a single pipeline or group onto a new identity bound only to the narrow role. Keep the old binding available for fast rollback.
4. **Watch for 403s.** Alert on audit events with `responseStatus.code == 403` for the migrated subject. Each one is either a missing permission or something that should never have worked.
5. **Remove the broad binding** after a full release cycle with no unexpected denials.

A small shadow-test script:

```bash
#!/usr/bin/env bash
set -euo pipefail
SUBJECT="system:serviceaccount:ci:deployer-v2"
while IFS=$'\t' read -r verb group resource ns; do
  res="$resource"; [[ "$group" != "core" ]] && res="$resource.$group"
  if ! kubectl auth can-i "$verb" "$res" -n "$ns" --as="$SUBJECT" >/dev/null; then
    echo "DENIED: $verb $res in $ns"
  fi
done < observed-actions.tsv
```

## Step 5: Keep it from drifting back

Clean RBAC degrades unless something stops it.

- **Manage RBAC as code.** Roles and bindings live in Git and are applied by your GitOps tool. Manual `kubectl create clusterrolebinding` becomes a policy violation.
- **Enforce with admission policy.** Use Kyverno, OPA Gatekeeper, or the built-in `ValidatingAdmissionPolicy` to reject new bindings to `cluster-admin` outside an allow-list, and to reject roles containing wildcards.
- **Review periodically.** Re-run the inventory quarterly and diff it against the previous baseline.

A `ValidatingAdmissionPolicy` that blocks new `cluster-admin` bindings except for an approved group:

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: restrict-cluster-admin-bindings
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: ["rbac.authorization.k8s.io"]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["clusterrolebindings"]
  validations:
    - expression: >
        object.roleRef.name != 'cluster-admin' ||
        object.subjects.all(s, s.kind == 'Group' && s.name == 'platform-admins')
      message: "cluster-admin may only be bound to the platform-admins group"
```

Remember to create a matching `ValidatingAdmissionPolicyBinding`, and test that your break-glass process still works with the policy in place.

## Common mistakes

- **Granting `list` on secrets "just to see names".** `list` returns the full objects, including data.
- **Forgetting aggregated ClusterRoles.** The built-in `admin`, `edit`, and `view` roles aggregate rules from any ClusterRole carrying the matching label. A CRD installer can silently widen `edit`.
- **Binding to the `system:authenticated` group.** On some managed platforms this includes identities far outside your organization. Never bind to it.
- **Leaving long-lived static tokens.** Prefer short-lived projected tokens and cloud workload identity over secrets of type `kubernetes.io/service-account-token`.
- **Treating namespace isolation as a security boundary on its own.** It is only a boundary if RBAC, network policy, and pod security standards all agree.

## Where to start

- [ ] Export every binding to `cluster-admin` and every subject with `secrets`, `pods/exec`, `bind`, `escalate`, or `impersonate`.
- [ ] Turn on API server audit logging and retain at least 30 days.
- [ ] Set `automountServiceAccountToken: false` as the default for application service accounts.
- [ ] Replace the CI admin binding with a namespaced deployer role, or move to GitOps.
- [ ] Bind humans through IdP groups only, with a separate break-glass path.
- [ ] Add an admission policy that blocks new wildcard roles and unapproved `cluster-admin` bindings.
- [ ] Schedule a quarterly RBAC diff review.

If you want a second pair of eyes on your cluster's RBAC or a staged migration plan, Avero can help.
