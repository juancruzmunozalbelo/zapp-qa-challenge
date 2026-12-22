# Private deployment (optional extra)

**You do not need this folder to review the challenge.** The validator, tests and dashboard work offline.
This folder publishes the dashboard behind a login and stores synthetic reports in Langfuse. The delivery ZIP excludes it.

## Data flow

1. A manual GitHub Actions run on main creates the synthetic reports.
2. `publish.mjs` sends them to a Cloudflare Worker. The Worker keeps each report in KV for seven days.
3. A timer on a private server runs `sync.mjs` every two minutes. It imports new reports into Langfuse.
4. The same job sends aggregate counts to the Worker. That snapshot expires after 30 minutes.

Pushes and pull requests do not call the judge or send reports.

## Files

| File | Purpose |
| --- | --- |
| `worker.mjs`, `worker.test.mjs` | Protected dashboard, report relay and tests |
| `publish.mjs` | Report upload from GitHub Actions |
| `sync.mjs`, `metrics.mjs` | Import into Langfuse and aggregate counts |
| `compose.yml` | Langfuse Community. The interface listens on loopback only |
| `zapp-qa-sync.service`, `zapp-qa-sync.timer` | Scheduled import |

`sync.mjs` also needs `langfuse.ts` from [this folder](langfuse.ts) in the same server folder.
The deployment process must replace `__DASHBOARD__` in `worker.mjs` with the dashboard HTML.

## Access and secrets

- The dashboard uses single sign-on through the `AUTH_SSO` service binding. Only the owner can start a session. It lasts eight hours.
- `GATE_SESSION_SECRET` signs the sessions. Do not reuse a relay key for it.
- `WRITE_KEY` uploads reports, `READ_KEY` downloads them and `METRICS_KEY` publishes counts. Use a different value for each one.
- The `RUNS` binding selects the KV namespace. `QA_URL` gives the Worker address to the server.
- GitHub Actions reads `ZAPP_QA_WRITE_KEY` and `DEEPSEEK_API_KEY` from repository secrets.
- Keep `.env` and `relay.env` outside Git. Use an SSH tunnel to open Langfuse.

## Limits

The stored data is synthetic. Agreement counts include repeated evaluations of the same examples.
They do not measure the quality of the bot. The local HTML file does not request private metrics.
