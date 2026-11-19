# Nx caching: local by default, remote when you want it

Nx caches the result (terminal output and files) of every cacheable task, keyed by a hash of the
task's inputs. If nothing that affects a task changed, Nx replays the result instead of running it.

## Local cache (default)

Nothing to set up. Configured in [`nx.json`](../nx.json):

| Setting          | Value                                                                                                |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `cacheDirectory` | `.nx/cache` (git-ignored)                                                                            |
| `maxCacheSize`   | `5GB` (oldest entries are evicted)                                                                   |
| cached targets   | `build`, `build-storybook`, `test`, `typecheck`, `lint`                                              |
| `namedInputs`    | `production` excludes tests/stories/configs, so editing a test doesn't invalidate dependents' builds |

Useful commands:

```bash
pnpm nx reset                              # clear the local cache
```

```bash
NX_SKIP_NX_CACHE=true pnpm nx run ui:test  # bypass the cache for one run
```

In CI the local cache directory is persisted between runs with `actions/cache`, so you get
cross-run caching without any external service.

## Adding a remote (shared) cache

A remote cache shares results between developers and CI. Configure it with environment variables
(shell, CI secrets, or a git-ignored root `.env`, which Nx loads automatically). Copy
[`.env.example`](../.env.example) to get started. With no variables set, Nx uses the local cache
only.

### Option A: self-hosted HTTP cache (bundled)

Nx speaks an open HTTP protocol for remote caches. [`tools/nx-cache-server`](../tools/nx-cache-server)
is a zero-dependency implementation (~150 lines, tested) that you can run anywhere:

```bash
NX_CACHE_READ_TOKENS=dev-token NX_CACHE_WRITE_TOKENS=ci-token pnpm nx run nx-cache-server:start
```

```bash
docker build -t nx-cache-server tools/nx-cache-server
```

```bash
docker run -p 3333:3333 -v nx-cache:/data -e NX_CACHE_READ_TOKENS=dev-token -e NX_CACHE_WRITE_TOKENS=ci-token nx-cache-server
```

Point Nx at it:

```bash
NX_SELF_HOSTED_REMOTE_CACHE_SERVER=http://localhost:3333
NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN=dev-token
```

| Endpoint              | Result                                                      |
| --------------------- | ----------------------------------------------------------- |
| `GET /v1/cache/:hash` | `200` artifact · `404` miss · `401` bad token               |
| `PUT /v1/cache/:hash` | `200` stored · `403` read-only token · `409` already exists |
| `GET /health`         | `200 ok`                                                    |

Any server that implements Nx's self-hosted cache OpenAPI spec works the same way: swap the URL.

### Option B: Nx Cloud

```bash
pnpm nx connect
```

This writes an `nxCloudId` into `nx.json`. In CI, set `NX_CLOUD_ACCESS_TOKEN`. Nx Cloud adds
distributed task execution and run analytics on top of caching.

### What about the S3 / GCS / Azure / shared-fs packages?

`@nx/s3-cache`, `@nx/gcs-cache`, `@nx/azure-cache` and `@nx/shared-fs-cache` are **deprecated**.
Their design is affected by [CVE-2025-36852 ("CREEP")](https://www.cve.org/CVERecord?id=CVE-2025-36852):
anyone who can write to the bucket (for example, a PR build) can poison artifacts that other
machines later trust. Use Option A or B instead.

## Security model (CREEP mitigation)

1. **Split tokens.** Developers and PR builds get **read-only** tokens. Only CI runs on the
   default branch get the **write** token. See the `NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN`
   expression in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).
2. **Immutable entries.** The bundled server refuses to overwrite an existing hash (`409`).
3. **Atomic writes.** Artifacts are written to a temp file and renamed, so readers never see a
   partial tarball.

## Verified behaviour

From a clean local cache:

1. CI (write token) runs `test typecheck build`: 12 tasks executed and uploaded.
2. `nx reset` simulates a new machine.
3. A developer (read-only token) runs the same command: **12/12 cache hits from the remote**.
4. The read-only token tries to upload: `403`.
