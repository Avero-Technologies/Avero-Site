---
title: "GitOps with Argo CD in Production: App of Apps, Sync Waves, Drift and Promotion"
slug: "gitops-argocd-production-patterns"
date: "2026-11-03"
category: "DevOps"
author: "Avero Engineering"
excerpt: "Installing Argo CD takes an afternoon; running it well across many clusters and environments takes design. Repository layout, ApplicationSets and app of apps, sync waves and hooks, drift handling, environment promotion, and the access model that keeps GitOps secure."
tags: ["GitOps", "Argo CD", "Kubernetes", "Continuous Delivery", "Platform Engineering"]
readingTime: "5 min read"
featured: false
---

GitOps has a simple promise: the desired state of your clusters lives in Git, and a controller continuously makes reality match it. Argo CD is one of the most widely used tools for this, and getting a first application syncing is easy. The hard parts come later: dozens of services, several environments, multiple clusters, ordering dependencies, secrets, and the question of how a change moves from staging to production without someone copying YAML by hand.

This post covers the patterns that hold up in production and the decisions you should make early, because they are expensive to change later.

## Separate application code from deployment configuration

Keep Kubernetes manifests (or Helm values, or Kustomize overlays) in a repository separate from application source code, or at least in a clearly separate path with its own pipeline. The reasons are practical:

- CI builds an image from the source repository, then opens a pull request (or commits) to the config repository with the new image digest. The config repository's history becomes a clean deployment log.
- Argo CD does not re-sync every time someone edits a README in the application repository.
- Access control differs: many people can change application code; fewer should be able to change production deployment configuration.

A layout that scales reasonably:

```text
platform-config/
  bootstrap/
    root-app.yaml
  apps/
    payments/
      base/
      overlays/
        dev/
        staging/
        prod/
    search/
      base/
      overlays/
  platform/
    ingress-nginx/
    cert-manager/
    external-secrets/
  appsets/
    tenant-apps.yaml
    platform.yaml
```

## Bootstrap with app of apps, scale with ApplicationSets

The **app of apps** pattern uses one root `Application` that points at a directory of other `Application` manifests. You install Argo CD, apply the root app once, and everything else is declared in Git, including Argo CD's own configuration.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: root
  namespace: argocd
spec:
  project: platform
  source:
    repoURL: https://git.example.com/platform-config.git
    targetRevision: main
    path: appsets
  destination:
    server: https://kubernetes.default.svc
    namespace: argocd
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

For many similar applications across many clusters, writing one `Application` per combination does not scale. **ApplicationSets** generate Applications from a template and a generator: a list, the clusters registered in Argo CD, directories in Git, or a matrix of these.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: tenant-apps
  namespace: argocd
spec:
  goTemplate: true
  generators:
    - matrix:
        generators:
          - git:
              repoURL: https://git.example.com/platform-config.git
              revision: main
              directories:
                - path: apps/*
          - clusters:
              selector:
                matchLabels:
                  env: staging
  template:
    metadata:
      name: '{{ .path.basename }}-{{ .name }}'
    spec:
      project: tenants
      source:
        repoURL: https://git.example.com/platform-config.git
        targetRevision: main
        path: '{{ .path.path }}/overlays/staging'
      destination:
        server: '{{ .server }}'
        namespace: '{{ .path.basename }}'
      syncPolicy:
        automated:
          prune: true
          selfHeal: true
        syncOptions:
          - CreateNamespace=true
```

A common combination: app of apps for bootstrapping and platform components, ApplicationSets for tenant workloads.

## Order deployments with sync waves and hooks

Some resources must exist before others. CRDs before the custom resources that use them, a namespace and its secrets before the Deployment, a database migration before the new application version. Argo CD handles this with **sync waves** and **resource hooks**.

Resources are applied in ascending wave order (the default wave is 0, and negative waves are allowed). Argo CD waits for each wave to become healthy before moving on.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: payments-migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/payments@sha256:<digest>
          args: ["migrate", "up"]
```

Two cautions. First, migrations run as hooks must be backward compatible with the currently running version, because a failed sync can leave old pods running against a new schema. Second, keep the wave structure shallow; deeply chained waves make syncs slow and failures hard to read.

For cross-application ordering (the platform must be ready before tenants), use waves on the `Application` resources in the app of apps. Recent Argo CD versions do not assess the health of child `Application` resources by default, so check the documentation for your version and enable the Application health check if you rely on this.

## Handle drift deliberately

Drift is any difference between Git and the cluster. Some drift is a problem (someone ran `kubectl edit` in production); some is expected (a HorizontalPodAutoscaler changes `replicas`, a controller injects a field).

- **Enable `selfHeal`** for most applications, so manual changes are reverted. This is what makes Git the real source of truth.
- **Use `ignoreDifferences`** for fields that other controllers legitimately own:

```yaml
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas
  syncPolicy:
    syncOptions:
      - RespectIgnoreDifferences=true
```

- **Alert on OutOfSync** applications that stay out of sync for longer than a threshold. Argo CD exposes Prometheus metrics such as `argocd_app_info` with sync and health status labels.
- **Restrict direct write access** to production clusters. If engineers routinely need `kubectl edit` there, the GitOps workflow is missing something.

Be careful with `prune: true` on critical resources. Pruning deletes resources removed from Git, which is the intended behavior, but a bad refactor can delete a namespace or a PersistentVolumeClaim. Use the `argocd.argoproj.io/sync-options: Prune=false` annotation on resources that must never be pruned automatically.

## Promote between environments with pull requests

The cleanest promotion model treats each environment as a directory (or a values file) and promotion as a change to that directory. A typical flow:

1. CI builds and pushes an image, then updates `overlays/dev` with the new digest.
2. After automated tests pass in dev, a job opens a pull request that copies the same digest to `overlays/staging`.
3. Promotion to `overlays/prod` is a pull request that requires approval from the owning team, and optionally waits for a staging soak period.

Promote **immutable digests**, not tags, so that what you tested is exactly what you deploy. Tools such as Argo CD Image Updater or Kargo can automate parts of this, but the underlying model, a reviewed change in Git per environment, should be clear first.

Avoid using long-lived Git branches per environment. Merging between branches tends to drift over time, and differences between environments get hidden in merge history instead of being visible in overlays.

## Secure the GitOps control plane

Argo CD can change everything in every cluster it manages, which makes it a high-value target.

- **AppProjects** restrict which repositories, clusters, namespaces and resource kinds each team's applications can use. Do not let tenant applications use the `default` project.
- **SSO and RBAC** for the Argo CD UI and API, mapped to IdP groups. Disable the local admin account after setup.
- **No plaintext secrets in Git.** Use External Secrets Operator, Sealed Secrets or SOPS, so Git holds references or encrypted values only.
- **Protect the config repository** with branch protection and required reviews on production paths, since a merge there is a production deployment.

## Common mistakes

- **One giant Application** containing every resource, so a single broken manifest blocks all syncs.
- **Disabling selfHeal** because it "reverted my fix". The fix belongs in Git.
- **Mutable image tags** in manifests, which make syncs non-reproducible.
- **Environment branches** that drift apart over months.
- **Tenant apps in the `default` project** with access to every cluster and namespace.

## Where to start

- [ ] Split deployment configuration from application source and define a directory layout.
- [ ] Bootstrap Argo CD with a root app of apps, including its own configuration.
- [ ] Introduce ApplicationSets for repeated per-cluster or per-tenant apps.
- [ ] Turn on selfHeal, with documented `ignoreDifferences` for controller-owned fields.
- [ ] Implement promotion by pull request with immutable digests.
- [ ] Create AppProjects per team and connect Argo CD to SSO.

If you want help designing or hardening a GitOps platform on Argo CD, Avero can help.
