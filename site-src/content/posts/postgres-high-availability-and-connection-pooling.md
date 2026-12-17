---
title: "PostgreSQL High Availability and Connection Pooling: Replicas, Failover and PgBouncer"
slug: "postgres-high-availability-and-connection-pooling"
date: "2026-11-24"
category: "Reliability"
author: "Avero Engineering"
excerpt: "Many PostgreSQL outages are not disk failures, they are connection storms, slow failovers and applications that cannot reconnect. How replication and failover really work, how to size and configure PgBouncer, and how to make applications survive a primary switch."
tags: ["PostgreSQL", "High Availability", "PgBouncer", "Databases", "SRE"]
readingTime: "6 min read"
featured: false
---

When a PostgreSQL-backed service goes down, the database server itself is often healthy. What failed was something around it: the application opened too many connections and hit `max_connections`, a failover took longer than expected because clients cached the old primary's address, or a read replica fell far behind and served stale data to users who had just written something.

High availability for PostgreSQL is a system that includes replication, failover orchestration, connection management and application behavior. This post covers each part and the trade-offs between them.

## Replication: what you actually get

PostgreSQL's built-in streaming replication ships write-ahead log (WAL) records from the primary to one or more standbys, which replay them continuously. Standbys can serve read-only queries (hot standby).

The key setting is whether replication is **asynchronous** or **synchronous**:

- **Asynchronous** (the default): the primary confirms a commit as soon as it is durable locally. Standbys may lag. If the primary fails, recently committed transactions may not exist on the standby. Your RPO is greater than zero.
- **Synchronous:** the primary waits for one or more standbys to confirm before acknowledging the commit. Committed data survives the loss of the primary, but every write pays the network round trip, and if the synchronous standby is unavailable, writes can block.

A common middle ground is quorum-based synchronous replication with more than one candidate:

```ini
# postgresql.conf on the primary
synchronous_standby_names = 'ANY 1 (standby_a, standby_b)'
synchronous_commit = on
```

With two standbys, one can fail without blocking writes. You can also set `synchronous_commit` per transaction, keeping it on for financial writes and relaxing it for less critical data.

Monitor lag on every standby:

```sql
SELECT application_name,
       state,
       sync_state,
       write_lag,
       flush_lag,
       replay_lag
FROM pg_stat_replication;
```

## Failover: managed versus self-managed

Replication gives you a copy. Failover is the process of deciding the primary is gone, promoting a standby, and redirecting clients. It is harder than it looks, mainly because of split brain: two nodes both believing they are primary and accepting writes.

**Managed services** (Amazon RDS Multi-AZ, Aurora, Cloud SQL, Azure Database for PostgreSQL) handle detection, promotion and DNS updates for you. Failover behavior and timing vary by service and configuration; read your provider's documentation and test it, rather than assuming.

**Self-managed** clusters on VMs or Kubernetes typically use Patroni (with etcd, Consul or the Kubernetes API as the consensus store) or a Kubernetes operator such as CloudNativePG. These tools use leader election and fencing to keep a single primary. A minimal Patroni section that controls failover safety:

```yaml
bootstrap:
  dcs:
    ttl: 30
    loop_wait: 10
    retry_timeout: 10
    maximum_lag_on_failover: 1048576
    synchronous_mode: true
    postgresql:
      use_pg_rewind: true
```

`maximum_lag_on_failover` prevents promotion of a standby that is too far behind; `synchronous_mode` makes Patroni only promote a standby that was synchronous. The trade-off is availability: in some failure combinations, Patroni will refuse to promote rather than lose data. That is usually the right choice, but make it consciously.

## Connection exhaustion: the most common self-inflicted outage

Each PostgreSQL connection is a separate backend process with its own memory. Hundreds of connections work; thousands usually do not, even if `max_connections` allows them, because of memory use and contention. Yet modern deployments multiply connections quickly: 40 pods, each with a pool of 20, is 800 connections before any batch jobs or admin sessions.

Symptoms of trouble include `FATAL: sorry, too many clients already`, rising latency under load as backends contend, and a thundering herd after a deploy or failover when every pod reconnects at once.

Check what is actually connected:

```sql
SELECT usename, application_name, state, count(*)
FROM pg_stat_activity
GROUP BY usename, application_name, state
ORDER BY count(*) DESC;
```

Many `idle` connections from one application point to an oversized client pool. Connections stuck in `idle in transaction` point to application bugs that hold transactions open, which also block vacuum and can hold locks.

## PgBouncer: pooling done properly

PgBouncer sits between applications and PostgreSQL and multiplexes many client connections onto a small number of server connections. The pooling mode determines how aggressively it does this:

| Mode | Server connection is assigned for | Compatibility |
| --- | --- | --- |
| Session | The whole client session | Everything works; limited multiplexing |
| Transaction | One transaction | High multiplexing; session state does not persist between transactions |
| Statement | One statement | Multi-statement transactions not allowed; rarely used |

Transaction mode gives the biggest benefit, with constraints. Session-level features such as `SET` without `LOCAL`, advisory locks held across transactions, `LISTEN`, and temporary tables that outlive a transaction do not behave as expected. Prepared statements historically did not work in transaction mode; PgBouncer 1.21 added support for protocol-level prepared statements through the `max_prepared_statements` setting. Check your driver's behavior against your PgBouncer version.

A starting configuration:

```ini
[databases]
app = host=10.0.1.10 port=5432 dbname=app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 5000
default_pool_size = 40
reserve_pool_size = 10
reserve_pool_timeout = 3
server_idle_timeout = 300
query_wait_timeout = 30
max_prepared_statements = 200
```

Size `default_pool_size` from the database side, not the client side. A useful starting point is a small multiple of the database server's CPU cores for active queries, then adjust from measured wait times. More server connections than the database can serve concurrently only adds contention.

Where to run PgBouncer is a trade-off. A central pool (a few PgBouncer instances behind a load balancer or a Kubernetes Service) gives the best multiplexing. A sidecar per pod is simpler to reason about but multiplexes less. Managed alternatives such as Amazon RDS Proxy provide similar pooling with tighter integration into failover and IAM authentication, at a cost and with their own compatibility rules.

Watch PgBouncer itself. The admin console exposes `SHOW POOLS;` and `SHOW STATS;`. A growing `cl_waiting` count means clients are queuing for server connections: either the pool is too small or queries are too slow.

## Make applications survive failover

Even a well-run failover drops connections. Applications must be written to handle it:

- **Reconnect with backoff and jitter.** Without jitter, every pod reconnects in the same second.
- **Retry idempotent operations,** and only those. A retry of a non-idempotent write after an ambiguous error can apply it twice; use idempotency keys.
- **Avoid caching DNS forever.** Managed failovers usually update a DNS record. Some runtimes cache resolved addresses for the life of the process; configure a short TTL.
- **Use multi-host connection strings** where your driver supports them. libpq-based drivers accept several hosts and `target_session_attrs=read-write` to find the current primary:

```text
postgresql://app@db-a:5432,db-b:5432/app?target_session_attrs=read-write&connect_timeout=5
```

- **Set statement and idle timeouts** so that stuck sessions do not pin connections forever: `statement_timeout`, `idle_in_transaction_session_timeout`, and `lock_timeout` for migrations.

## Read replicas and consistency

Sending reads to replicas reduces load on the primary, but replication lag means a user may not see their own write. Route reads that follow a write (for example, the page shown after saving a form) to the primary, or wait until the replica has replayed past the write's WAL position. Send only lag-tolerant reads, such as reports and search, to replicas by default.

## Common mistakes

- **Raising `max_connections`** to fix connection errors, which moves the failure from rejected connections to memory pressure.
- **Never testing failover,** so the first real one reveals cached DNS and missing retries.
- **Transaction pooling with session features,** causing intermittent and confusing bugs.
- **Ignoring `idle in transaction` sessions,** which hold locks and block vacuum.
- **Synchronous replication with a single standby,** which turns a standby outage into a write outage.

## Where to start

- [ ] Measure connections per application and state with `pg_stat_activity`.
- [ ] Put PgBouncer (or a managed proxy) in front of the database and size pools from the database side.
- [ ] Set `idle_in_transaction_session_timeout` and `statement_timeout` defaults.
- [ ] Decide asynchronous or quorum synchronous replication based on your RPO.
- [ ] Add reconnect with jitter and idempotent retries to every client.
- [ ] Run a controlled failover in staging, then in production during a maintenance window, and time it.

If you want help designing PostgreSQL high availability or tracking down connection problems, Avero can help.
