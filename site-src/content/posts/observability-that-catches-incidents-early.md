---
title: "Observability That Catches Incidents Early: Signals, OpenTelemetry and Alerts Worth Waking Up For"
slug: "observability-that-catches-incidents-early"
date: "2026-12-09"
category: "DevOps"
author: "Avero Engineering"
excerpt: "More dashboards do not mean earlier detection. How to instrument services with OpenTelemetry, alert on symptoms users feel, and build a small set of dashboards that take an on-call engineer from page to cause in minutes."
tags: ["Observability", "OpenTelemetry", "Prometheus", "Alerting", "On-call"]
readingTime: "6 min read"
featured: false
---

The first sign of many incidents is still a customer message, or a colleague in a chat channel asking "is the site slow for anyone else?" That is usually not because the team lacks monitoring. It is because they have plenty of it, pointed at the wrong things: hundreds of dashboards, alerts on CPU and disk, and logs that nobody can query quickly under pressure.

Catching incidents early is a design problem. You need the right signals, collected consistently, with alerts tied to user impact and dashboards that support a specific workflow. This post describes how to get there.

## Three signals, one question each

Metrics, logs and traces are often described as the "three pillars". It is more useful to think of each by the question it answers best.

- **Metrics: is something wrong, and how big is it?** Cheap to store, fast to query, ideal for alerting and trends. Weak on detail: a metric tells you error rate went up, not which customer or code path.
- **Traces: where is it wrong?** A trace follows one request across services, showing where time is spent and where errors originate. Essential once you have more than a handful of services.
- **Logs: why is it wrong?** Detailed, event-level context: the exception, the input that caused it, the decision a service made.

The value comes from **connecting** them. A latency spike on a dashboard should link to example traces from that period, and a slow span in a trace should link to the logs emitted during it. That connection depends on shared identifiers, chiefly trace IDs in logs and consistent resource attributes such as `service.name` across all three signals.

## Instrument once with OpenTelemetry

OpenTelemetry (OTel) is a CNCF project that provides vendor-neutral APIs, SDKs and a collector for traces, metrics and logs. Instrumenting with OTel means you can change or combine backends without re-instrumenting code.

### In the application

Most languages have automatic instrumentation for common frameworks and clients (HTTP servers, gRPC, database drivers, message queues). Start there, then add manual spans around important business operations.

Set resource attributes consistently through environment variables:

```bash
export OTEL_SERVICE_NAME="checkout-api"
export OTEL_RESOURCE_ATTRIBUTES="service.version=2.14.0,deployment.environment=production"
export OTEL_EXPORTER_OTLP_ENDPOINT="http://otel-collector.observability:4317"
export OTEL_TRACES_SAMPLER="parentbased_traceidratio"
export OTEL_TRACES_SAMPLER_ARG="0.1"
```

`service.version` matters more than it looks: it lets you compare error rates and latency between versions during a rollout, which is one of the fastest ways to catch a bad deploy.

### In the collector

Run the OpenTelemetry Collector as the single path for telemetry leaving your clusters. It batches, enriches, filters and routes data, and it shields applications from backend changes.

```yaml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  memory_limiter:
    check_interval: 1s
    limit_percentage: 80
    spike_limit_percentage: 20
  k8sattributes: {}
  resource:
    attributes:
      - key: k8s.cluster.name
        value: prod-eu-1
        action: upsert
  batch: {}

exporters:
  otlphttp/traces:
    endpoint: https://traces.example.internal
  prometheusremotewrite:
    endpoint: https://metrics.example.internal/api/v1/write
  otlphttp/logs:
    endpoint: https://logs.example.internal

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, resource, batch]
      exporters: [otlphttp/traces]
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, resource, batch]
      exporters: [prometheusremotewrite]
    logs:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, resource, batch]
      exporters: [otlphttp/logs]
```

Put `memory_limiter` first in each pipeline so the collector sheds load rather than crashing under a telemetry spike, which tends to happen exactly during incidents. Some components, such as the Prometheus remote write exporter and the Kubernetes attributes processor, ship in the collector's contrib distribution rather than the core one, so check which build you are running.

### Sampling deliberately

Keeping every trace is expensive at scale. Head-based sampling (deciding at the start of a request, as in the environment variables above) is simple and cheap. Tail-based sampling, done in the collector after a trace completes, lets you keep all errors and slow requests while sampling routine successes. Tail sampling needs all spans of a trace to reach the same collector instance, so plan the topology before you enable it.

## Alert on symptoms, investigate causes

The most important change most teams can make is to page on **symptoms users experience**, not on causes.

- **Symptoms:** error rate, latency, failed checkouts, stale data, queue age. These mean users are affected now.
- **Causes:** high CPU, a pod restart, a full disk, a replica down. These *might* affect users, or might be absorbed harmlessly by redundancy.

A cause-based page that wakes someone for a pod restart that users never noticed trains people to ignore alerts. A symptom-based page is almost always actionable.

For request-driven services, the RED method (Rate, Errors, Duration) gives you the core symptoms. For infrastructure resources, the USE method (Utilization, Saturation, Errors) gives you diagnostic metrics, which belong on dashboards and in tickets more than in pages.

```yaml
groups:
  - name: checkout-symptoms
    rules:
      - alert: CheckoutHighErrorRate
        expr: |
          sum(rate(http_server_request_duration_seconds_count{service_name="checkout-api", http_response_status_code=~"5.."}[5m]))
          /
          sum(rate(http_server_request_duration_seconds_count{service_name="checkout-api"}[5m]))
          > 0.02
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "Checkout 5xx ratio above 2% for 5 minutes"
          dashboard: "https://grafana.example.internal/d/checkout-overview"
          runbook_url: "https://runbooks.example.internal/checkout/high-errors"

      - alert: CheckoutLatencyHigh
        expr: |
          histogram_quantile(0.99,
            sum by (le) (rate(http_server_request_duration_seconds_bucket{service_name="checkout-api"}[5m]))
          ) > 1.5
        for: 10m
        labels:
          severity: page
```

Metric and label names depend on your instrumentation and how your backend translates OpenTelemetry semantic conventions, so adjust them to what your system actually exposes. Once you have SLOs, replace fixed thresholds like these with error budget burn-rate alerts, which are better at separating real problems from noise.

### Rules for every paging alert

- It indicates **current or imminent user impact**.
- It is **actionable**: someone can do something about it now.
- It links to a **runbook** and a **dashboard**.
- It has an **owner** who reviews it when it fires falsely.

Anything that fails these tests should become a ticket, a dashboard panel, or be deleted.

### Do not forget the silent failures

Symptom alerts on traffic can miss total outages: if no requests arrive, the error rate is not high, it is undefined. Cover this with:

- **Synthetic checks** from outside your network that exercise key journeys.
- **Absence alerts** for critical metrics, so a broken exporter or scrape does not look like a quiet night.

```yaml
- alert: CheckoutMetricsMissing
  expr: absent(up{job="checkout-api"} == 1)
  for: 10m
  labels:
    severity: page
```

## Dashboards that support a workflow

A good dashboard answers the questions an on-call engineer asks, in order. A useful structure has three levels:

1. **Service overview** (one per service): request rate, error ratio, latency percentiles, saturation of the most constrained resource, and SLO and budget status. Deployment markers overlaid so you can see if a change lines up with a problem.
2. **Dependency view:** the same RED metrics for each downstream dependency (database, cache, third-party APIs) as seen from the service. Most incidents are "something we call got slow".
3. **Resource drill-down:** USE metrics for pods, nodes and databases, for when the first two levels point at capacity.

Keep panels few and labeled with units and thresholds. Link panels to traces (via exemplars, if your stack supports them) and to pre-filtered log queries for the same service and time range.

## Common mistakes

- **Unbounded label cardinality.** User IDs, full URLs or request IDs as metric labels can overwhelm a time-series database. Put them in traces and logs instead.
- **Unstructured logs.** Plain-text logs are hard to query under pressure. Log structured JSON with consistent fields, including trace ID and span ID.
- **Inconsistent service names** across metrics, logs and traces, which breaks correlation.
- **Alerting on averages,** which hide the tail where users suffer.
- **No telemetry on the telemetry.** Monitor collector drop rates, queue sizes and exporter failures.

## Where to start

1. Pick your most critical user-facing service and instrument it with OpenTelemetry, including `service.name`, `service.version` and environment.
2. Route its telemetry through an OpenTelemetry Collector with a memory limiter and batching.
3. Write two symptom-based paging alerts (error ratio and tail latency) with runbooks, plus one absence alert and one synthetic check.
4. Build a single service overview dashboard with deployment markers and links to traces and logs.
5. Review every existing paging alert against the four rules above and demote or delete the ones that fail.

The goal is not more telemetry; it is faster, calmer answers when something breaks. If you want help designing an observability stack and alerting strategy around your services, Avero can work through it with your team.
