---
title: "Kubernetes Network Policies: Rolling Out Default Deny Without Breaking Production"
slug: "kubernetes-network-policies-default-deny"
date: "2026-11-05"
category: "Kubernetes"
author: "Avero Engineering"
excerpt: "By default, every pod in a Kubernetes cluster can talk to every other pod. Default deny network policies fix that, but a careless rollout can take down DNS, health checks and half your services. A staged approach: observe real traffic, write allow rules, then enforce namespace by namespace."
tags: ["Kubernetes", "Network Policy", "Segmentation", "Cilium", "Zero Trust"]
readingTime: "6 min read"
featured: false
---

A fresh Kubernetes cluster has a flat network. Any pod can open a connection to any other pod in any namespace, and usually to the cloud metadata endpoint and the internet as well. That is convenient during development and a gift to an attacker after the first compromised container: lateral movement needs no exploit, just a network connection.

NetworkPolicy is the built-in answer. The idea is simple, select pods and declare which traffic is allowed, but the details trip up many teams. This post explains how network policies actually behave, then walks through a staged rollout to default deny that avoids the usual outages.

## How NetworkPolicy works (and what surprises people)

A few rules explain most of the confusing behavior:

1. **Policies are allow lists.** There is no "deny" rule in the core API. A pod becomes isolated for a direction (ingress or egress) as soon as any policy selects it for that direction. From then on, only traffic allowed by some policy is permitted.
2. **Policies are additive.** If several policies select a pod, the allowed traffic is the union of all of them. Order does not matter.
3. **Both ends must agree.** For a connection from pod A to pod B, A's egress policies must allow it and B's ingress policies must allow it, if each side is isolated in that direction.
4. **Enforcement depends on your CNI.** The API server accepts NetworkPolicy objects even if your network plugin ignores them. Calico, Cilium and other policy-capable plugins enforce them; some basic configurations do not. Verify before you rely on it.
5. **Replies are allowed automatically.** Policies are stateful for established connections, so you do not write rules for return traffic.

## Step 1: confirm enforcement

Before anything else, prove that your cluster enforces policies. Create a test namespace with two pods, apply a deny policy, and check that traffic stops:

```bash
kubectl create namespace netpol-test
kubectl -n netpol-test run server --image=nginx:1.27 --port=80 --expose
kubectl -n netpol-test run client --image=busybox:1.36 --restart=Never \
  --rm -it -- wget -qO- -T 3 http://server
# Expect the nginx welcome page

kubectl -n netpol-test apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: {}
  policyTypes: ["Ingress"]
EOF

kubectl -n netpol-test run client --image=busybox:1.36 --restart=Never \
  --rm -it -- wget -qO- -T 3 http://server
# Expect a timeout
```

If the second request still succeeds, your CNI is not enforcing policies, and the rest of this work will have no effect until that changes.

## Step 2: observe real traffic

The biggest risk in a default deny rollout is not knowing what talks to what. Guessing leads to outages. Get data first:

- **Flow logs from your CNI.** Cilium's Hubble, Calico's flow logs and similar features show source pod, destination pod, port and verdict.
- **Service mesh telemetry,** if you run a mesh, shows service-to-service calls.
- **Cloud VPC flow logs** help for egress to managed services, though they show node IPs rather than pods in many setups.

Collect at least a week of flows, and longer if there are monthly batch jobs. Build a per-namespace map: who calls this namespace, on which ports, and what does it call out to.

## Step 3: write the baseline policies

For each namespace, start with a small, standard set. First, default deny for both directions:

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

Second, allow DNS. Forgetting this is the most common cause of outages during a rollout, because egress default deny blocks DNS lookups to CoreDNS:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns-egress
  namespace: payments
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - protocol: UDP
          port: 53
        - protocol: TCP
          port: 53
```

Note the single list item containing both `namespaceSelector` and `podSelector`. That means "pods with this label **in** that namespace". Writing them as two separate list items would mean "any pod in kube-system, **or** any pod with that label in the policy's own namespace", which is a much wider rule. This YAML subtlety causes real security gaps.

Check the labels on your DNS pods; `k8s-app: kube-dns` is common for CoreDNS, but managed platforms vary.

Third, allow the specific application flows you observed:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-allow-from-gateway
  namespace: payments
spec:
  podSelector:
    matchLabels:
      app: payments-api
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress
          podSelector:
            matchLabels:
              app.kubernetes.io/name: ingress-nginx
      ports:
        - protocol: TCP
          port: 8080
```

Remember the matching egress rule on the client side if the client namespace is also default deny for egress.

## Step 4: handle the cases that break

A short checklist of traffic that is easy to forget:

- **Kubelet health checks.** Liveness and readiness probes come from the node. How they interact with policies depends on the CNI; many plugins always allow host-to-pod traffic for the local node, but verify yours.
- **Ingress controllers and load balancers.** With some cloud load balancer modes, traffic arrives with the client's source IP or a node IP rather than a pod identity. You may need `ipBlock` rules for the load balancer's subnets.
- **Metrics scraping.** Prometheus in a monitoring namespace needs ingress to every metrics port.
- **Webhooks.** Admission webhooks are called by the API server, which is often outside the pod network. Blocking them can break deployments cluster-wide.
- **Cloud metadata endpoint.** Blocking egress to `169.254.169.254` is a good thing for most workloads, but pods that use node-level credentials will fail. Move them to workload identity first.
- **External services.** Core NetworkPolicy only supports IP blocks for external egress, not DNS names. For egress to SaaS APIs by hostname, use CNI extensions (such as Cilium's FQDN policies) or route through an egress proxy.

## Step 5: enforce namespace by namespace

Roll out in this order:

1. **Ingress default deny first,** for a low-risk namespace. Ingress mistakes are easier to spot and fix than egress mistakes.
2. **Watch denied flows.** Most policy-capable CNIs can log or export dropped flows. Any unexpected drop is either a missing rule or something you should not have allowed anyway.
3. **Expand to more namespaces,** then add **egress default deny,** which is where DNS and external dependencies show up.
4. **Make it the default for new namespaces.** A namespace template, a GitOps base, or a Kyverno generate rule can create the default deny and DNS policies automatically whenever a namespace is created.

Some CNIs offer an audit or "policy enforcement off" mode, which lets you apply policies and see what would be dropped before enforcing. If yours does, use it.

## Step 6: test policies continuously

Policies drift as services change. Add connectivity tests to your pipeline or a scheduled job: from a test pod in each namespace, check that expected connections succeed and that forbidden ones (such as calling another tenant's database) fail. Tools exist for this, but a small script running `kubectl exec` with `nc -z` or `wget` checks against a list of expectations is often enough.

## Common mistakes

- **Assuming policies are enforced** without testing the CNI.
- **Forgetting DNS** when enabling egress default deny.
- **Splitting `namespaceSelector` and `podSelector` into separate list items** and accidentally allowing far more than intended.
- **Using pod IPs** in `ipBlock`. Pod IPs change; use selectors for in-cluster traffic.
- **Treating NetworkPolicy as encryption or authentication.** It controls reachability. Use mTLS for identity and confidentiality between services.

## Where to start

- [ ] Prove your CNI enforces NetworkPolicy with a simple test namespace.
- [ ] Turn on flow visibility and collect at least a week of traffic data.
- [ ] Write default deny, allow DNS and observed-flow policies for one namespace.
- [ ] Enforce ingress default deny there, monitor drops, then expand.
- [ ] Add egress default deny once ingress is stable.
- [ ] Generate baseline policies automatically for every new namespace.

If you want help planning a network segmentation rollout for your clusters, Avero can help.
