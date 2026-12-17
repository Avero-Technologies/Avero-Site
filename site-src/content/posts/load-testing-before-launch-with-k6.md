---
title: "Load Testing Before Launch with k6: Realistic Traffic, Honest Thresholds, Useful Results"
slug: "load-testing-before-launch-with-k6"
date: "2026-07-08"
category: "Reliability"
author: "Avero Engineering"
excerpt: "A load test is only as good as its traffic model. How to design load, stress, spike and soak tests in k6 that resemble production, encode pass/fail criteria as thresholds, and read the results without fooling yourself."
tags: ["Load Testing", "k6", "Performance", "Launch Readiness"]
readingTime: "7 min read"
featured: false
---

Most pre-launch load tests answer a question nobody asked. A script hammers the home page with a fixed number of virtual users, the graph stays green, and the team ships. Then real users arrive with a different mix of requests, logged-in sessions, cache misses and retries, and the system falls over at a fraction of the "tested" load.

The fix is not a bigger test. It is a test that models real traffic, has explicit pass/fail criteria, and is read alongside server-side telemetry. This post shows how to do that with [k6](https://k6.io), an open-source load testing tool that uses JavaScript for test scripts.

## Start with questions, not scripts

Before writing any code, write down what you need to know. Typical launch questions:

- Can we serve the **expected peak** (plus headroom) while meeting our latency and error targets?
- Where is the **breaking point**, and what breaks first: database connections, CPU, a third-party API, a rate limit?
- Does the system **degrade gracefully** under overload, or does it collapse?
- Does performance stay stable over **hours**, or do memory, connections or disk slowly leak?
- How quickly does it **recover** after a spike?

Each question maps to a test type.

| Test type | Shape | Answers |
|---|---|---|
| Smoke | Very low load, short | Does the script and environment work at all? |
| Load | Ramp to expected peak, hold | Do we meet targets at planned traffic? |
| Stress | Ramp beyond peak in steps | Where and how do we break? |
| Spike | Sudden jump, then drop | Do autoscaling and queues absorb bursts? Do we recover? |
| Soak | Moderate load for hours | Leaks, slow degradation, log/disk growth |

## Build a realistic traffic model

### Derive the numbers from data

Pull request rates and endpoint mix from existing access logs, APM or analytics. If this is a brand-new product, estimate from business inputs (expected signups, campaign traffic, peak hour share) and write the assumptions down so they can be challenged.

You want, at minimum:

- Peak requests per second, and the ratio of peak to average.
- The top endpoints by volume and by cost (a search endpoint may be 5% of traffic and 60% of database load).
- Read/write ratio, and how many requests are authenticated.
- Realistic payloads and data cardinality: thousands of distinct users and products, not one test account hitting one cached item.

### Use an open model (arrival rate), not just virtual users

There are two ways to generate load:

- **Closed model**: a fixed number of virtual users (VUs) loop through requests. When the system slows down, each VU waits longer, so the request rate *drops*. This hides problems, because the load generator politely backs off exactly when the system is struggling.
- **Open model**: requests arrive at a fixed rate regardless of how fast the system responds. Real internet traffic behaves like this; users do not wait for each other.

In k6, the open model is expressed with arrival-rate executors. For launch readiness, prefer them.

## A realistic k6 script

```javascript
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { SharedArray } from 'k6/data';

const users = new SharedArray('users', () => JSON.parse(open('./users.json')));
const BASE = __ENV.BASE_URL;

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-arrival-rate',
      exec: 'browse',
      startRate: 20,
      timeUnit: '1s',
      preAllocatedVUs: 200,
      maxVUs: 1000,
      stages: [
        { target: 200, duration: '5m' },   // ramp to expected peak
        { target: 200, duration: '20m' },  // hold
        { target: 0, duration: '2m' },
      ],
    },
    checkout: {
      executor: 'constant-arrival-rate',
      exec: 'checkout',
      rate: 15,
      timeUnit: '1s',
      duration: '27m',
      preAllocatedVUs: 100,
      maxVUs: 400,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{scenario:browse}': ['p(95)<300', 'p(99)<800'],
    'http_req_duration{scenario:checkout}': ['p(95)<600'],
    checks: [{ threshold: 'rate>0.99', abortOnFail: true, delayAbortEval: '1m' }],
  },
};

export function browse() {
  group('product page', () => {
    const id = Math.floor(Math.random() * 5000) + 1;
    const res = http.get(`${BASE}/api/products/${id}`, {
      tags: { name: 'GET /api/products/:id' },
    });
    check(res, { 'status 200': (r) => r.status === 200 });
  });
  sleep(Math.random() * 3);
}

export function checkout() {
  const user = users[Math.floor(Math.random() * users.length)];
  const login = http.post(`${BASE}/api/login`, JSON.stringify(user), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'POST /api/login' },
  });
  check(login, { 'logged in': (r) => r.status === 200 });

  const token = login.json('token');
  const order = http.post(
    `${BASE}/api/orders`,
    JSON.stringify({ sku: 'TEST-SKU', qty: 1 }),
    {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      tags: { name: 'POST /api/orders' },
    }
  );
  check(order, { 'order created': (r) => r.status === 201 });
}
```

A few things worth copying:

- **Separate scenarios per user journey**, each with its own rate, so the mix matches production.
- **The `name` tag** groups URLs with IDs into one metric series. Without it, every product ID becomes its own time series and the results are unreadable.
- **`SharedArray`** loads test data once and shares it across VUs, keeping memory use on the load generator sane.
- **Thresholds per scenario**, because a checkout call and a cached read should not share a latency budget.

## Thresholds are your launch criteria

Thresholds turn a load test from a graph into a decision. When a threshold fails, k6 exits with a non-zero code, which makes the test usable as a CI or release gate.

Good thresholds come from your SLOs, not from what the test happened to produce last time. If your SLO says 99% of checkout requests complete in under 600 ms, that is your threshold. Use percentiles (p95, p99), never averages: an average can look healthy while one request in twenty takes seconds.

`abortOnFail` is useful for stress tests against shared environments: if the error rate goes past a limit, stop rather than keep hurting a system that is already down.

## Stress, spike and soak variants

Reuse the same functions and change only the scenario shapes.

```javascript
// Stress: step up beyond expected peak to find the knee
stages: [
  { target: 200, duration: '5m' },
  { target: 300, duration: '5m' },
  { target: 400, duration: '5m' },
  { target: 500, duration: '5m' },
  { target: 0, duration: '3m' },
],

// Spike: jump with almost no ramp, then fall back
stages: [
  { target: 50, duration: '2m' },
  { target: 600, duration: '30s' },
  { target: 600, duration: '3m' },
  { target: 50, duration: '30s' },
  { target: 50, duration: '5m' },   // watch recovery
],
```

For a soak test, hold around typical (not peak) load for several hours and watch memory, connection pools, queue depth, disk and log volume rather than latency alone.

## Making the environment honest

The most common reasons load test results do not transfer to production:

- **Undersized or differently shaped environment.** If staging has one database replica and production has three, results are not comparable. Test against production-like capacity, or test production itself in a controlled window with care.
- **Hot caches and tiny datasets.** Seed realistic data volumes and randomize IDs.
- **Mocked or excluded dependencies.** If payment, email or search providers are stubbed, document it, and test their rate limits separately.
- **The load generator is the bottleneck.** Watch CPU and network on the machines running k6. If k6 reports "insufficient VUs" or drops iterations, increase `maxVUs` or distribute the load.
- **Rate limiting and WAF rules** blocking test traffic from a few IPs, which looks like a perfect result or a total failure depending on configuration.

## Reading the results

k6's end-of-test summary is a starting point, not the answer. Correlate the timeline of k6 metrics with server-side dashboards:

1. **Find the knee.** In a stress test, look for the step where latency percentiles bend upward while throughput stops growing. That is your practical capacity.
2. **Identify the first saturated resource.** CPU, database connections, thread pools, a downstream service, or a lock. Fix the first bottleneck, rerun, and find the next.
3. **Check error types, not just rates.** 429s, 502s, 503s and timeouts point to very different causes.
4. **Watch `dropped_iterations`.** With arrival-rate executors, dropped iterations mean k6 could not start requests on time, usually because there were not enough VUs because responses were slow. That is a signal about the system, not noise.
5. **Look at recovery.** After a spike, latency should return to baseline. If it stays high, you may have retry storms, queue backlogs or a connection pool that never recovers.

Stream results to your metrics backend (k6 supports several outputs, including Prometheus remote write) so test runs sit on the same dashboards as production telemetry.

## Pre-launch checklist

- Traffic model documented, with sources and assumptions.
- Smoke test passes in the target environment.
- Load test at expected peak plus headroom meets SLO-derived thresholds.
- Stress test identifies the breaking point and the first bottleneck.
- Spike test shows autoscaling and recovery behavior.
- Soak test of several hours shows no resource drift.
- Results reviewed with server-side metrics, and fixes retested.
- The test is in version control and can be rerun before every major release.

## Where to start

Pick your single most important user journey, write a k6 scenario for it with an arrival-rate executor and thresholds taken from your SLO, and run it against a production-like environment this week. One honest test of one critical path is worth more than a dozen synthetic tests of the home page. Then add journeys until the mix looks like real traffic.

If you want help building a launch-readiness test plan or interpreting the results, Avero's reliability team can work through it with you.
