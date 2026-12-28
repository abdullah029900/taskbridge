# Deployment

TaskBridge deploys to **AWS Amplify Gen 3** — the platform introduced at re:Invent (Nov 2026), *not* an upgrade of Gen 2. If you have used Amplify Gen 1/Gen 2 before, forget `amplify init`, `amplify push`, `npx ampx sandbox`, Cognito pools and DynamoDB: none of those apply. Gen 3 provides **managed PostgreSQL (17/Aurora) + Better Auth + a PostgREST Data API + hosting** behind the `aws amplifygen3` CLI.

> Verified against current AWS documentation (docs.amplify.aws → "Amplify Gen 3", the AWS docs page "AWS Amplify (Gen 3) and Amplify Hosting compared", and hands-on Gen 3 reports). Where behavior below could not be verified in this environment, it is marked ⚠️ with the official command to check.

## 0. Prerequisites

| Requirement | Detail |
| --- | --- |
| AWS account | With Amplify Gen 3 enabled (Basic plan is $0: 25 apps, 2 backends, 1 GB DB/backend) |
| AWS CLI v2 | Gen 3 lives inside the CLI as `aws amplifygen3` |
| Node.js | ≥ 22.12 (builds run on Node 24) |
| IAM user for the CLI | Attach the Amplify Gen 3 service policy from the official docs; set a zero-spend budget first |

```bash
aws --version                      # AWS CLI v2 with the amplifygen3 subcommand
node -v                            # >= 22.12
aws configure                      # access key + secret for the CLI user
```

## 1. One-time project init

From the repository root (this already contains `amplify.jsonc` and `migrations/`):

```bash
aws amplifygen3 local init --app taskbridge --type fullstack
```

This creates/validates local files only (no cloud resources). If starting from a fresh clone of a repo that already has them, this step is a no-op check.

Telemetry (optional but recommended for CI cleanliness):

```bash
aws amplifygen3 telemetry disable
```

## 2. Create the cloud app and first deploy

```bash
aws amplifygen3 create      # provisions the app + preview & production environments (~10 s)
aws amplifygen3 deploy      # uploads, builds, applies migrations, health-checks (~2-3 min)
```

The first deploy applies `migrations/0001_taskbridge_init.sql` to the **preview** environment's PostgreSQL and prints the URL, e.g. `https://preview-<hash>--taskbridge.amplify.app`.

Useful commands:

```bash
aws amplifygen3 backend info          # backend URL (needed for OAuth callbacks / trusted origins)
aws amplifygen3 db query              # psql into the managed database (Docker or --psql /usr/bin/psql)
aws amplifygen3 db lint --env preview --psql /usr/bin/psql   # security lint on migrations
aws amplifygen3 logs                  # deployment/backend logs
```

## 3. Environment variables & secrets

Non-secret build-time values (`AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY`) are injected automatically by the platform — `next.config.ts` already forwards them.

Set application secrets per environment (values are read from stdin, never echoed):

```bash
aws amplifygen3 var set AUTH_SECRET --secret --scope BACKEND -e preview -e production
```

| Variable | Scope | Notes |
| --- | --- | --- |
| `AUTH_SECRET` | Backend | Session signing secret in production (`openssl rand -hex 32`) |
| `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Backend | Only if you attach an explicit S3 bucket for attachments (see §5) |
| `DATABASE_PATH`, `STORAGE_LOCAL_PATH` | — | **Local dev only**; never set in the cloud |

`.env.example` documents the names; no `.env` file is ever committed.

## 4. Authentication configuration

`amplify.jsonc` enables email/password via Amplify's managed Better Auth. After the first deploy you have real URLs, so update `trustedOrigins`:

```jsonc
"trustedOrigins": [
  "https://preview-<hash>--taskbridge.amplify.app",
  "https://taskbridge.amplify.app",
  "http://localhost:3000"
]
```

then redeploy both environments (`aws amplifygen3 deploy` and `aws amplifygen3 deploy --env production`). Email verification / password reset are handled by the managed auth server; local dev instead surfaces the links in-app (see README).

To add a social provider (optional), the pattern is a `socialProviders` block in `amplify.jsonc` with the client id inline and the secret as a backend variable (`${env:…}`), callback URL = `<backend URL>/auth/callback/<provider>` — ⚠️ verify current options via `aws amplifygen3 local init --help` and the auth-config JSON schema shipped with the CLI.

## 5. Attachments storage

- **Default**: keep the local-disk driver path out of production and attach S3 through the storage driver in `server/storage.ts` (`putFile` → `PutObject` with SSE + private ACL; `readFile` → presigned GET). Create a private bucket, then set the four `S3_*` backend variables (§3).
- The Next.js attachment routes already authorize every upload/download/delete against workspace membership, so the bucket stays private with no public access.
- Block public access at the bucket level; enable SSE-S3 (or SSE-KMS) and default encryption.

## 6. Production deploy & verification

```bash
aws amplifygen3 deploy --env production
```

Production is a **separate backend with its own empty database** — the migration runs again there on first deploy. Expect:

1. `Migrations applied (1 applied)` in the deploy output
2. `aws amplifygen3 db lint --env production` clean
3. Site answers 200 at the production URL
4. Register a user, create a workspace/project/task, upload an attachment, check the dashboard reflects real data

Then update `trustedOrigins` with the production URL and redeploy (sign-in requires the origin to be trusted).

## 7. Git-based CI (recommended)

Connect the repo so every push deploys automatically:

```bash
aws amplifygen3 git connect          # GitHub.com or GitLab.com OAuth flow ⚠️ see CLI help
```

After connecting:

- pushes to the default branch deploy to **production**
- pull requests deploy to **preview** (enhanced PR previews)
- migrations in `migrations/` apply automatically during each deploy, in order, exactly once

Gen 3 notes vs old Amplify Hosting: config file is `amplify.jsonc` (not `amplify.yml`); secrets use `var set --secret` (not SSM by hand); monorepos use `create --filter` / `app edit --root-dir`; environments track branch patterns via `env edit --git-branch`. There is **no Bitbucket/CodeCommit support** and no custom build images.

## 8. Rollback & operations

```bash
aws amplifygen3 deployments list     # recent deployments
aws amplifygen3 rollback            # instant rollback to the previous release (⚠️ current syntax via CLI help)
aws amplifygen3 backend user delete --env production --email <address> --yes   # remove a user
```

Database backups/snapshots are managed by the platform (⚠️ check current restore options in the Amplify console before relying on them for compliance).

## 9. Local ↔ production parity checklist

- [ ] `npx tsc --noEmit` passes
- [ ] `npm test` — all 67 tests green
- [ ] `npm run build` succeeds locally (catches prerender issues early)
- [ ] `migrations/0001_taskbridge_init.sql` updated for any schema change (and `server/db/schema.sql` mirrored)
- [ ] No new secret committed (`.env` is git-ignored; only names in `.env.example`)
- [ ] `aws amplifygen3 db lint` clean

## 10. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Sign-in callback lands on `/auth/callback/error?error=invalid_code` | OAuth secret mis-copied (watch for BOM/whitespace) or callback URL not registered — see §4 |
| Everything returns empty after deploy | A table has no RLS policy/grant — check `migrations/` runs and `db lint` |
| Migrations not applied | Deploy output says `Migrations applied (0 applied)`? File naming must be `<order>_<name>.sql` in `migrations/` |
| `db query`/`db lint` wants Docker | Pass a local psql 16+: `--psql /usr/bin/psql` |
| Build fails on Next.js | Run `npm run build` locally first; Node 24 in the cloud build |
