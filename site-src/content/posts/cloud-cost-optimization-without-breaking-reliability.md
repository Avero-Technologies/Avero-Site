---
title: "Cloud Cost Optimization Without Breaking Reliability"
slug: "cloud-cost-optimization-without-breaking-reliability"
date: "2026-11-18"
category: "Architecture"
author: "Avero Engineering"
excerpt: "Cost cutting that causes an outage is not savings. A sequenced approach to rightsizing, Spot capacity, commitments, autoscaling and tagging that lowers the bill while protecting the headroom your services need."
tags: ["FinOps", "Cloud Cost", "AWS", "Kubernetes", "Rightsizing"]
readingTime: "6 min read"
featured: false
---

Every cloud bill has waste in it. The trouble is that some of what looks like waste is actually headroom, redundancy and burst capacity that keeps your services up. Teams under budget pressure who remove the wrong things discover the difference during the next traffic spike or zone failure.

Good cost work treats reliability as a constraint, not an afterthought. This post sets out an order of operations that tends to find real savings first and leaves the riskier changes until you have the data to make them safely.

## Step 0: make spend visible and attributable

You cannot optimize what you cannot attribute. Before touching any resource, make sure every pound, dollar or rupee can be traced to a team, service and environment.

### Tagging with enforcement

Agree on a small, mandatory tag set, for example `team`, `service`, `environment` and `cost-center`. Then enforce it rather than hoping for it:

```hcl
provider "aws" {
  region = "eu-west-1"

  default_tags {
    tags = {
      team        = var.team
      service     = var.service
      environment = var.environment
      cost-center = var.cost_center
    }
  }
}
```

Back this up with organization-level controls (on AWS, tag policies and, where appropriate, SCPs that deny creating untagged resources) and activate the tags as cost allocation tags in billing. In Kubernetes, use consistent labels on namespaces and workloads so tools that split cluster costs can attribute them.

### Shared costs and unit economics

Some costs are genuinely shared: networking, observability, the Kubernetes control plane. Decide how to allocate them (by usage, by headcount, or as a central platform cost) and be consistent.

Then move beyond total spend to **unit costs**: cost per thousand requests, per active customer, per GB processed. A rising bill with a falling unit cost is often a healthy business growing. A flat bill with a rising unit cost is a problem.

## Step 1: remove what nobody uses

The safest savings are resources that serve no traffic at all:

- Unattached block storage volumes and old snapshots with no retention requirement.
- Idle load balancers and unused elastic IP addresses.
- Forgotten development and test environments, especially ones running 24/7.
- Orphaned resources from failed deployments or deleted projects.
- Log groups and buckets with no retention or lifecycle policy, growing forever.

A quick way to find unattached EBS volumes:

```bash
aws ec2 describe-volumes \
  --filters Name=status,Values=available \
  --query 'Volumes[].{ID:VolumeId,SizeGiB:Size,Type:VolumeType,Created:CreateTime}' \
  --output table
```

Delete with care: snapshot first if in doubt, and confirm with the owning team. Then put guardrails in place so the waste does not return: TTL labels on ephemeral environments, scheduled shutdown of non-production outside working hours, and lifecycle rules on storage.

## Step 2: rightsize with real data

Rightsizing is where reliability risk starts, because you are reducing headroom. Do it with evidence:

- Use at least two to four weeks of utilization data covering your normal business cycle, including month-end or campaign peaks.
- Size against **high percentiles** (p95 or p99) of CPU and memory, not averages.
- Account for failure scenarios. A service spread over three zones at 60% utilization must absorb a zone loss; the remaining two zones would run at roughly 90%. That may be too tight.
- Memory is less forgiving than CPU. CPU contention slows things down; memory exhaustion kills processes.

### Kubernetes requests

In Kubernetes, the cluster is sized by **requests**, so inflated requests are pure waste and missing requests are a reliability risk. Compare requests to usage:

```promql
# Ratio of actual CPU usage (p95 over 7 days) to requested CPU, per container
quantile_over_time(0.95,
  sum by (namespace, pod, container) (
    rate(container_cpu_usage_seconds_total{container!=""}[5m])
  )[7d:5m]
)
/
sum by (namespace, pod, container) (
  kube_pod_container_resource_requests{resource="cpu"}
)
```

Containers consistently well below 1 are over-requested. Containers above 1 are relying on spare node capacity and may be throttled or squeezed when neighbors get busy. The Vertical Pod Autoscaler in recommendation mode is a useful second opinion.

### Newer instance generations and architectures

Moving to newer instance generations, or to ARM-based instances such as AWS Graviton where your software supports it, often improves price-performance. Treat it as a migration: build multi-architecture images, run performance tests, and roll out gradually.

### Storage classes

Review storage types: on AWS, gp3 volumes let you provision IOPS and throughput independently of size, which is often cheaper than gp2 for the same performance. Use object storage lifecycle rules to move infrequently accessed data to cheaper tiers, after checking retrieval costs and latency for your access patterns.

## Step 3: let autoscaling do the work

Static capacity sized for peak is paid for 24 hours a day. Autoscaling lets you pay for peak only at peak, but only if it is reliable:

- Scale on metrics that track load (requests per pod, queue depth), not just CPU.
- Scale up fast and down slowly to avoid flapping.
- Keep a sensible minimum so cold-start time does not hurt users during sudden spikes.
- Load test the scale-out path, including node provisioning time.

For Kubernetes, node autoscalers with consolidation (such as Karpenter) can bin-pack workloads onto fewer nodes. Protect services with PodDisruptionBudgets and topology spread before enabling aggressive consolidation.

## Step 4: use Spot capacity where interruption is acceptable

Spot (or preemptible) instances are significantly cheaper than On-Demand but can be reclaimed by the provider. On AWS you get a two-minute interruption notice. That makes them a good fit for:

- Stateless, horizontally scaled services with multiple replicas.
- Batch, CI runners, data processing and other retryable work.
- Development and test environments.

And a poor fit for single-instance databases, stateful services without replication, or anything that cannot tolerate abrupt termination.

Make Spot safe by **diversifying** across many instance types and zones, handling termination signals gracefully, and keeping a baseline of On-Demand capacity for critical services. A Karpenter NodePool can express this:

```yaml
apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: spot-stateless
spec:
  template:
    metadata:
      labels:
        workload-class: stateless
    spec:
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot"]
        - key: karpenter.k8s.aws/instance-category
          operator: In
          values: ["c", "m", "r"]
        - key: karpenter.k8s.aws/instance-generation
          operator: Gt
          values: ["5"]
      nodeClassRef:
        group: karpenter.k8s.aws
        kind: EC2NodeClass
        name: default
      taints:
        - key: spot
          value: "true"
          effect: NoSchedule
```

Only workloads that tolerate the `spot` taint land there, which keeps the decision explicit per service.

## Step 5: commit last, not first

Commitments such as AWS Savings Plans and Reserved Instances, Azure reservations and savings plans, or Google Cloud committed use discounts trade flexibility for a lower rate. They are powerful but easy to get wrong:

- **Commit after rightsizing and autoscaling,** not before. Otherwise you lock in a discount on waste.
- **Commit to your baseline,** the level of usage you are confident will persist, not your peak. Let On-Demand and Spot cover the variable part.
- **Prefer flexible instruments** where the discount difference is small. On AWS, Compute Savings Plans apply across instance families, regions and some serverless and container compute, while EC2 Instance Savings Plans give a deeper discount in exchange for committing to an instance family in a region.
- **Ladder commitments** over time (buying in smaller tranches every few months) instead of one large purchase, so they expire on a staggered schedule and adapt to change.
- Track coverage and utilization monthly. Unused commitment is waste you have prepaid.

## Watch the hidden line items

Some of the costliest surprises are not compute:

- **Data transfer:** cross-zone traffic, NAT gateway processing and internet egress. Keep chatty services zone-aware where it does not compromise availability, and use VPC endpoints for heavy traffic to cloud services.
- **Observability:** high-cardinality metrics and verbose logs can grow faster than the systems they monitor. Set retention, sample traces, and drop labels nobody queries.
- **Managed service defaults:** over-provisioned database instances, unused read replicas, and backups retained longer than policy requires.

## What not to cut

Some spend is insurance. Before removing it, check with whoever owns reliability:

- Multi-zone redundancy for production services.
- Capacity headroom sized for a zone failure or known traffic peaks.
- Backups, cross-region copies and DR standby environments that support your agreed RTO and RPO.
- Security logging and retention required by policy, regulation or customer contracts.

## Where to start

1. Enforce a mandatory tag set and activate cost allocation tags; get a per-team, per-service view.
2. Run an idle resource sweep and add guardrails so it stays clean.
3. Rightsize your top ten cost drivers using p95/p99 data and zone-failure headroom.
4. Move stateless and batch workloads to diversified Spot capacity with graceful termination.
5. Only then, buy commitments for the stable baseline and review coverage monthly.
6. Publish a monthly unit-cost report so savings and regressions are visible.

Cost work is never finished, but it should never be an outage risk either. If you want help building a FinOps practice that respects your reliability targets, Avero can work through it with your team.
