---
title: "HPA, KEDA or Karpenter? Choosing the Right Kubernetes Autoscaler (and Avoiding the Failure Modes)"
slug: "kubernetes-autoscaling-hpa-keda-karpenter"
date: "2026-06-10"
category: "Kubernetes"
author: "Avero Engineering"
excerpt: "Pod autoscaling and node autoscaling solve different problems, and most autoscaling incidents come from mixing them up. A practical guide to HPA, KEDA, Cluster Autoscaler and Karpenter, with the configs and failure modes that matter."
tags: ["Kubernetes", "Autoscaling", "KEDA", "Karpenter", "Capacity Planning"]
readingTime: "7 min read"
featured: true
---

Autoscaling in Kubernetes is really two separate control loops that have to cooperate. One decides **how many pods** a workload should run. The other decides **how many nodes** the cluster needs to host those pods. When teams say "autoscaling is broken", the cause is almost always one of these loops reacting to the wrong signal, or the two loops fighting each other on different timescales.

This post walks through what each tool actually does, when to pick it, and the specific misconfigurations we see most often in production clusters.

## The two layers

| Layer | Question it answers | Tools |
|---|---|---|
| Pod (workload) | How many replicas of this Deployment do I need right now? | Horizontal Pod Autoscaler (HPA), KEDA, Vertical Pod Autoscaler (VPA) |
| Node (infrastructure) | Do I have enough machines to schedule all pending pods, and am I wasting any? | Cluster Autoscaler, Karpenter |

The pod layer creates demand. The node layer supplies capacity. A node autoscaler does nothing until pods are `Pending` because they cannot be scheduled, and it only removes nodes when their pods can safely move elsewhere. Keep that chain in mind: if your HPA never scales out, Karpenter will never add nodes, no matter how well it is tuned.

## HPA: the default, and usually enough

The Horizontal Pod Autoscaler ships with Kubernetes. It reads metrics through the metrics APIs (resource metrics from metrics-server, or custom and external metrics through an adapter) and adjusts `replicas` on a Deployment or StatefulSet.

Use plain HPA when:

- The workload is request-driven and CPU or memory tracks load reasonably well.
- You never need to scale to zero.
- You can expose the right signal (for example, requests per second per pod) through a metrics adapter.

A production-grade HPA uses the `autoscaling/v2` API and an explicit `behavior` block:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout-api
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout-api
  minReplicas: 3
  maxReplicas: 40
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 65
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 0
      policies:
        - type: Percent
          value: 100
          periodSeconds: 30
    scaleDown:
      stabilizationWindowSeconds: 300
      policies:
        - type: Pods
          value: 2
          periodSeconds: 60
```

Two details matter here. First, CPU utilization is measured **relative to the container's CPU request**. If requests are wildly wrong, the percentage is meaningless: a pod requesting 100m that routinely uses 400m reads as 400% utilization. Second, the `behavior` block lets you scale up aggressively and scale down conservatively, which is almost always what you want for user-facing services.

## KEDA: event-driven scaling and scale-to-zero

KEDA (Kubernetes Event-Driven Autoscaling) is a CNCF project that extends the HPA rather than replacing it. You define a `ScaledObject`; KEDA creates and manages an HPA under the hood and feeds it external metrics from "scalers" for queues, streams, databases, Prometheus queries, cron schedules and more. KEDA also handles activation, which is what makes scaling between zero and one replica possible.

Use KEDA when:

- The real signal is outside the pod: queue depth, consumer lag, pending jobs.
- Workers should scale to zero when idle.
- You want to scale on a Prometheus query without running a separate metrics adapter.

```yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: invoice-worker
spec:
  scaleTargetRef:
    name: invoice-worker
  minReplicaCount: 0
  maxReplicaCount: 50
  cooldownPeriod: 300
  triggers:
    - type: aws-sqs-queue
      authenticationRef:
        name: keda-aws-irsa
      metadata:
        queueURL: https://sqs.eu-west-1.amazonaws.com/123456789012/invoices
        queueLength: "20"
        awsRegion: eu-west-1
```

Here `queueLength: "20"` means "aim for roughly 20 messages per replica". That target is a design decision: it should come from how fast one worker drains messages and how much latency the business accepts, not from a default.

For long-running, non-interruptible work, consider KEDA's `ScaledJob`, which launches Jobs per batch of events instead of scaling a Deployment that might be scaled down mid-task.

## Cluster Autoscaler vs Karpenter

Both add nodes when pods are unschedulable and remove nodes that are underused. They differ in how they think about capacity.

**Cluster Autoscaler** works with pre-defined node groups (AWS Auto Scaling groups, GKE node pools, Azure VM scale sets). It simulates whether a pending pod would fit on a new node from an existing group and scales that group. It is mature, supported on every major cloud, and predictable. Its limitation is that you must model instance types as node groups up front.

**Karpenter** provisions nodes directly from the cloud provider API based on the aggregate requirements of pending pods. Instead of node groups, you define `NodePool` constraints (architectures, instance families, capacity types, zones) and Karpenter chooses an instance that fits. It also actively **consolidates**: replacing or removing nodes when workloads could be packed onto fewer or cheaper machines. Karpenter originated on AWS and has providers for other clouds, so check the maturity of the provider for yours.

```yaml
apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: general
spec:
  template:
    spec:
      requirements:
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64", "arm64"]
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]
        - key: karpenter.k8s.aws/instance-category
          operator: In
          values: ["c", "m", "r"]
      nodeClassRef:
        group: karpenter.k8s.aws
        kind: EC2NodeClass
        name: default
  limits:
    cpu: "500"
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    consolidateAfter: 5m
```

A rough rule: choose Cluster Autoscaler when you want conservative, node-group-based behavior on any cloud; choose Karpenter (on AWS in particular) when you want flexible instance selection, mixed Spot and On-Demand, and active bin-packing, and you are prepared to manage disruption carefully.

## Failure modes we see repeatedly

### 1. Two controllers scaling the same Deployment

Defining a hand-written HPA **and** a KEDA `ScaledObject` for the same Deployment means two HPAs fighting over `replicas`. The result is flapping that looks random. KEDA already creates an HPA; delete the manual one. The same applies to GitOps tools: if `replicas` is set in the Deployment manifest and your sync tool enforces it, every sync resets the autoscaler's decision. Remove `replicas` from the manifest or tell the GitOps tool to ignore that field.

### 2. VPA and HPA on the same resource metric

Running VPA in auto mode on CPU while HPA scales on CPU utilization creates a feedback loop: VPA raises requests, which lowers utilization percentage, which makes HPA scale in. If you need both, let HPA scale on a custom or external metric and VPA manage requests, or run VPA in recommendation-only mode.

### 3. Scaling on a lagging or wrong metric

CPU is a proxy. For I/O-bound services, CPU may stay flat while latency climbs. For queue consumers, CPU tells you nothing about backlog. Pick the metric that reflects saturation for *that* workload: in-flight requests per pod, consumer lag, queue age. Also check how stale the metric is; a Prometheus query over a 5-minute rate window reacts much slower than a 1-minute one.

### 4. Missing or unrealistic resource requests

Node autoscalers schedule on **requests**, not actual usage. Pods without requests look free, get over-packed, and trigger evictions under pressure. Pods with inflated requests make the cluster scale out while nodes sit idle. Rightsizing requests is a prerequisite for any autoscaling to work.

### 5. Consolidation without disruption guardrails

Karpenter consolidation and Cluster Autoscaler scale-down both evict pods. Without `PodDisruptionBudget`s, a single consolidation can take out every replica of a service at once.

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout-api
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: checkout-api
```

Pair PDBs with topology spread constraints so replicas land in different zones, and use the `karpenter.sh/do-not-disrupt: "true"` annotation for pods that must never be interrupted voluntarily.

### 6. Cold-start time longer than your scaling headroom

A new node can take a minute or more to join and become ready, plus image pull and application warm-up. If traffic spikes faster than that, autoscaling cannot save you. Options: keep a higher `minReplicas`, run low-priority "overprovisioning" placeholder pods that get preempted when real pods need space, reduce image size, and use readiness probes that reflect real readiness.

### 7. No upper bounds

`maxReplicas` and NodePool `limits` are cost and blast-radius controls. A retry storm or a bad metric can otherwise scale you into a quota limit or an unexpected bill. Set limits deliberately and alert when you approach them.

## A short decision checklist

- Is the load signal inside the pod (CPU, memory, RPS)? Start with **HPA**.
- Is the signal external (queue, stream, schedule), or do you need scale-to-zero? Use **KEDA**, and only KEDA, for that workload.
- Do you want node groups you control explicitly, on any cloud? **Cluster Autoscaler**.
- Do you want flexible instance selection and consolidation, especially on AWS? **Karpenter**, with PDBs in place first.
- Are requests accurate? If not, fix that before tuning anything else.

## Where to start

1. Audit every Deployment for duplicate scalers, hard-coded `replicas` under GitOps, and VPA/HPA overlap.
2. Compare requests against observed p95 usage for your top services and correct the outliers.
3. Add PDBs and zone spread to every service with more than one replica.
4. Replace CPU-only scaling with a saturation metric for at least your most critical queue consumer or I/O-bound API.
5. Load test the scale-out path end to end, including node provisioning time, and record how long it takes to go from baseline to peak capacity.

Autoscaling is a reliability feature, not just a cost one, and it deserves the same testing as any other failure path. If you want a second pair of eyes on your cluster's scaling design, Avero can help review and tune it.
