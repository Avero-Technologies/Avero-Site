---
title: "SLOs and Error Budgets in Practice: From Picking SLIs to Burn-Rate Alerts"
slug: "slos-and-error-budgets-in-practice"
date: "2026-08-05"
category: "Reliability"
author: "Avero Engineering"
excerpt: "SLOs fail when they are treated as a dashboard exercise. A hands-on guide to choosing SLIs users actually feel, setting targets you can defend, and alerting on error budget burn rate with Prometheus."
tags: ["SLO", "SRE", "Prometheus", "Alerting", "Error Budgets"]
readingTime: "6 min read"
featured: false
---

Every team has a monitoring system. Far fewer have an agreed answer to the question "is the service reliable enough right now?" Service Level Objectives exist to answer exactly that, and error budgets turn the answer into decisions: ship faster, slow down, or spend the next sprint on reliability.

The concept is simple. The practice is where teams struggle: SLIs that measure the wrong thing, targets copied from a vendor contract, and alerts that still fire on CPU at 3 a.m. This post covers the parts that make SLOs work day to day.

## Vocabulary, briefly

- **SLI (Service Level Indicator):** a measurement of user-facing behavior, usually expressed as a ratio of good events to valid events. Example: the proportion of HTTP requests that returned a non-5xx response in under 400 ms.
- **SLO (Service Level Objective):** a target for that SLI over a window. Example: 99.9% of requests are good over a rolling 28 days.
- **Error budget:** what the SLO allows to go wrong. At 99.9%, the budget is 0.1% of requests in the window.
- **SLA:** a contractual promise, usually with financial consequences. Your internal SLO should be stricter than any SLA so you notice trouble before it costs money.

## Choosing SLIs users actually feel

An SLI should move when users are unhappy and stay flat when they are not. CPU, memory and pod restarts fail that test: they are causes, not symptoms.

Start from user journeys, not components. For each critical journey (log in, search, check out, upload a file), ask what "working" means to the person doing it. That usually reduces to a few SLI types:

| Service type | Typical SLIs |
|---|---|
| Request/response API | Availability (non-error ratio), latency (ratio of requests faster than a threshold) |
| Data pipeline | Freshness (age of newest processed data), correctness, coverage |
| Async job / queue | Time from enqueue to completion, proportion of jobs succeeding |
| Storage | Durability, read/write availability and latency |

### Where to measure

Measure as close to the user as you reasonably can. Load balancer or API gateway logs capture failures your application never sees (for example, a crashed pod that returns nothing). Application metrics give you richer labels. Synthetic probes catch total outages when no traffic arrives. Many teams use load balancer metrics as the primary source and application metrics for diagnosis.

### Define "good" precisely

Write the SLI specification down, including edge cases:

- Which requests are **valid**? Usually exclude health checks, and decide whether 4xx responses count. A 429 caused by your own rate limiter arguably is your failure; a 404 for a typo'd URL is not.
- What latency threshold is "good"? Express latency as a ratio ("requests under 400 ms") rather than a percentile target. Ratios compose cleanly into error budgets; percentiles do not.

## Setting targets you can defend

A target is a product decision dressed as a number. Some rules of thumb:

- **Start from current performance.** Measure the SLI for a few weeks before committing. Setting 99.99% for a service that currently achieves 99.5% simply means a permanently exhausted budget.
- **Don't promise more than your dependencies.** If a critical dependency offers a lower availability than your target and you have no fallback, the target is fiction.
- **Each extra nine is expensive.** Going from 99.9% to 99.99% shrinks a 30-day budget from roughly 43 minutes of full outage to roughly 4.3 minutes. That usually changes your architecture, on-call model and release process, not just your alerts.
- **Use a rolling window** (often 28 or 30 days) for operational decisions, and review targets quarterly.

## Recording SLIs in Prometheus

Assume a standard request counter and latency histogram:

```yaml
groups:
  - name: slo-checkout-recording
    rules:
      - record: sli:checkout_requests:rate5m
        expr: sum(rate(http_requests_total{service="checkout", route!="/healthz"}[5m]))

      - record: sli:checkout_errors:rate5m
        expr: sum(rate(http_requests_total{service="checkout", route!="/healthz", code=~"5.."}[5m]))

      - record: sli:checkout_error_ratio:rate5m
        expr: sli:checkout_errors:rate5m / sli:checkout_requests:rate5m

      # Latency SLI: share of requests slower than 400 ms
      - record: sli:checkout_slow_ratio:rate5m
        expr: |
          1 - (
            sum(rate(http_request_duration_seconds_bucket{service="checkout", le="0.4"}[5m]))
            /
            sum(rate(http_request_duration_seconds_count{service="checkout"}[5m]))
          )
```

Note that the latency threshold must match a histogram bucket boundary (`le="0.4"`). If your buckets do not include the threshold you care about, fix the buckets first.

You will need the same ratios over longer windows (30m, 1h, 6h, 3d) for alerting. Record them the same way with a different range, or compute them from the raw counters.

## Alerting on burn rate, not thresholds

The burn rate is how fast you are consuming error budget relative to the rate that would exactly exhaust it at the end of the window. A burn rate of 1 uses the whole budget in exactly one SLO window. A burn rate of 10 exhausts it in a tenth of the window.

For a 99.9% SLO, the budget ratio is 0.001. An error ratio of 0.0144 over an hour is a burn rate of 14.4.

The approach popularized by the Google SRE Workbook uses **multiple windows and multiple burn rates**:

| Severity | Burn rate | Long window | Short window | Budget consumed if sustained over the long window (30-day SLO) |
|---|---|---|---|---|
| Page | 14.4 | 1 hour | 5 minutes | 2% |
| Page | 6 | 6 hours | 30 minutes | 5% |
| Ticket | 1 | 3 days | 6 hours | 10% |

The long window gives significance: you only alert when a meaningful share of the budget is at risk. The short window makes the alert reset quickly once the problem is fixed, so you are not paged for an hour after recovery.

```yaml
groups:
  - name: slo-checkout-alerts
    rules:
      - alert: CheckoutErrorBudgetFastBurn
        expr: |
          (
            sli:checkout_error_ratio:rate1h > (14.4 * 0.001)
            and
            sli:checkout_error_ratio:rate5m > (14.4 * 0.001)
          )
          or
          (
            sli:checkout_error_ratio:rate6h > (6 * 0.001)
            and
            sli:checkout_error_ratio:rate30m > (6 * 0.001)
          )
        labels:
          severity: page
        annotations:
          summary: "Checkout is burning its 99.9% error budget fast"
          runbook_url: "https://runbooks.example.internal/checkout/slo"

      - alert: CheckoutErrorBudgetSlowBurn
        expr: |
          sli:checkout_error_ratio:rate3d > (1 * 0.001)
          and
          sli:checkout_error_ratio:rate6h > (1 * 0.001)
        labels:
          severity: ticket
```

These two alerts can replace a large number of cause-based alerts. Keep a small number of cause-based alerts only for things that will hurt users later but are invisible to the SLI today, such as a disk filling up or a certificate about to expire.

### Low-traffic services

Burn-rate alerts get noisy when traffic is low: two failures out of twenty requests is a 10% error ratio. Options include adding synthetic traffic, grouping several small services into one SLO, using a minimum request count in the alert expression, or accepting longer windows.

## Error budget policy: the part everyone skips

An SLO without a policy is a metric. Write a short, agreed document stating what happens at each budget level. For example:

- **Budget healthy:** normal release cadence; experiments and risky migrations allowed.
- **Budget below a set fraction:** releases need extra review; prioritize top reliability issues.
- **Budget exhausted:** freeze non-critical feature releases for that service until the SLI recovers; the next planning cycle includes reliability work from the postmortems.

Agree on the policy with product and engineering leadership **before** the budget runs out. Negotiating it during an incident does not work.

## Common mistakes

- **Too many SLOs.** Start with two or three per critical service. More than that and nobody looks at them.
- **SLOs on internal components that users never see,** while the user-facing path has none.
- **Averages for latency.** Use threshold ratios from histograms.
- **Counting only application errors,** missing load balancer 502s and timeouts.
- **Targets of 100%.** There is no budget to spend on releases, and every blip becomes an incident.
- **No review loop.** If the SLO is always met while users complain, the SLI is wrong. If it is always breached and nobody cares, the target is wrong.

## Where to start

1. Choose one critical user journey and write a one-page SLI specification: valid events, good events, measurement point.
2. Record the SLI for two to four weeks and look at the actual distribution.
3. Set an initial SLO slightly below current performance and a 28- or 30-day rolling window.
4. Add the multi-window burn-rate alerts above, with a runbook link, and retire the noisiest cause-based alerts they replace.
5. Write and agree on a one-page error budget policy.
6. Review after one quarter and adjust.

Done well, SLOs reduce alert noise and give engineering and product a shared language for trade-offs. If you would like help defining SLIs and wiring up burn-rate alerting for your services, Avero can support you through it.
