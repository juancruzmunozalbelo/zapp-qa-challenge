# Langfuse guide

Langfuse shows the results of the QA checks, one trace per case. It does not decide the release.
All imported data is **synthetic**. It comes from fixtures in this repository. It does not measure the bot in production.

## What you see

| Trace name | Source | Steps in the trace |
| --- | --- | --- |
| `offline-validation` | Validator run without a model | `financial-validator` |
| `conversation-review` | Validator plus the general judge | `financial-validator`, `judge-general` |
| `handoff-calibration` | Two rubrics on the same labelled case | `judge-general`, `judge-handoff` |

- **Session:** one imported report. The session ID is the content hash of the report, also stored as `runId`.
- **Tags:** `synthetic`, `case:H17`, `split:dev` or `split:holdout`, `source:mutations`, `validator`, `judge:general`, `judge:handoff`.
- **Metadata:** `synthetic`, `runId`, `relayRun`, `source`, `split`, `model`, `hashes` and `generatedAt`. Each judge step has its own `rubricHash`.
- **Tokens:** each judge step has the input and output tokens that the provider reported.

`relayRun` identifies the GitHub run and attempt. A file that you import by hand has no `relayRun`.
`not recorded` means that the report does not contain the value. Reports from `npm run eval` do not contain the model or the rubric hash.
`not declared` in `synthetic` means that neither the report nor the import path declared the origin.
Traces imported before this change have the old names `zapp-offline`, `zapp-deepseek`, `zapp-dev` and `zapp-holdout`. They have no tags or steps.

## What each score means

| Score | Values | Meaning |
| --- | --- | --- |
| `financial-amount`, `financial-fee`, `financial-rate` | MATCH, MISMATCH, UNVERIFIABLE | The value in the reply compared with the quote |
| `financial-quote` | REJECTED_QUOTE, UNVERIFIABLE | The bot offered payment after a quote error, or the text has a financial claim that the validator cannot check |
| `financial-none` | NO_CLAIM | The validator found no financial claim. This is not a pass |
| `judge` | PASS, FAIL, REVIEW | General judge on a conversation turn |
| `expected` | PASS, FAIL, REVIEW | Synthetic reference label. It is not a judge result |
| `general`, `handoff` | PASS, FAIL, REVIEW | Verdict of each rubric on a calibration case |
| `general-agreement`, `handoff-agreement` | 1, 0 | 1 if the verdict is equal to `expected` |

FAIL is a result about the test conversation. It is not a system error. REVIEW means that a person must decide.
A judge never overrides an error that the validator found.

## Views to build

Save these filters in the trace table, or use them in dashboard widgets.

1. **Judge comparison.** Filter by name `handoff-calibration` and tag `split:holdout`. Show the average of `general-agreement` and `handoff-agreement`. Group by session to compare runs.
2. **Cases to review.** Use the filter of view 1 with `handoff-agreement` = 0. Read the judge comment and compare it with `expected`.
3. **Stability of one case.** Filter by a tag such as `case:H17`. Compare the verdicts between sessions.
4. **Money errors.** Filter scores by `financial-*` names and the values MISMATCH or REJECTED_QUOTE. The comment shows the observed and expected values. Exclude `source:mutations`, because those defects are deliberate.
5. **Token use.** In the observations, group input and output tokens by `judge-general` and `judge-handoff`.

## Limits

- A repeated case is not a new case. The two published holdout runs use the same 24 cases. They give 48 traces, not 48 independent cases.
- Do not combine `dev` and `holdout`. The `dev` cases were used to adjust the rubric.
- The private dashboard combines all imported runs. Use Langfuse to compare one run or split.
- Do not average all scores together. They measure different things.
- Agreement compares a judge with synthetic labels. It is not bot accuracy.
- Steps have zero duration because the reports do not record latency.
- Cost stays empty if Langfuse has no price for the model. Do not read it as zero cost.
- The judge input is not in the report. A trace shows the case ID. Use that ID to find the conversation in `fixtures/`.

## Repeated imports

Trace, step and score IDs come from the report content. They did not change, so the stored history stays valid.
Langfuse replaces a score only when its ID, name and day are the same. The previous importer used the import time.
A second import on another day could thus add a duplicate score. The importer now uses the report time.

The Langfuse version in `compose.yml` also reads the stored record before it writes, and keeps its original date.
We checked this in the source code of that version. We did not test it on a live server.

## Apply the change on the server

Do these steps in the service folder. Do not print the environment files.

1. Stop the timer: `sudo systemctl stop zapp-qa-sync.timer`. Wait until `zapp-qa-sync.service` is inactive.
2. Record the trace and score totals. Copy `langfuse.ts`, `sync.mjs`, `metrics.mjs` and `processed` to a backup folder.
3. Copy `deploy/langfuse.ts`, `deploy/sync.mjs` and `deploy/metrics.mjs` to the service folder. **Do not delete `processed`.**
4. Run `sudo systemctl start zapp-qa-sync.service`. Read its result with `journalctl -u zapp-qa-sync.service -n 30`.
5. Confirm that the totals did not change if there was no new run. Then start the timer again.
6. Merge the `deploy/publish.mjs` change after step 5. The old importer would include the new `source` field in the ID.
7. Start one manual workflow. Confirm the new names, tags, steps and tokens. The totals must increase only by the new report.

No container, database or secret changes. To go back, stop the timer, restore the three files and start the timer.
If `publish.mjs` is already merged, revert it first.

### Optional: add the new labels to the stored history

New reports do not need this step. Langfuse does not recommend updates to stored traces, so make a volume backup first.

1. Get the session ID of a report without a network call: `node sync.mjs --check calibration-holdout.json`.
2. Find that session in Langfuse. **If it does not exist, stop.** The file is not the report that was imported, and an import would add new traces.
3. Import that one file: `node --env-file=.env sync.mjs calibration-holdout.json`.
4. Wait one minute. The trace and score totals must be the same as before. If they increase, stop and restore the backup.
5. Repeat for each report. Reports from the workflow artifact do not include `synthetic` or `source`. Those traces will show `not declared`.

## Errors

- The importer stops a report if Langfuse rejects one event. The error shows only the HTTP status, never the content.
- One bad relay run does not block the others or the metrics. The service ends with an error and tries the run again.
- A score name or value outside the dashboard contract stays in Langfuse and in the total. The log names it, and the dashboard does not show its group.

## Before an upgrade to Langfuse v4

The importer uses `/api/public/ingestion`, which Langfuse v3 supports. Langfuse deprecated this endpoint for traces and steps.
It is not available in the default write mode of v4. Move traces and steps to OpenTelemetry before that upgrade.
Also move the reads in `metrics.mjs` to the current APIs. Do not send the same IDs through both paths.

Sources: [public API](https://langfuse.com/docs/api-and-data-platform/features/public-api),
[data updates](https://langfuse.com/faq/all/tracing-data-updates),
[migration to v4](https://langfuse.com/integrations/native/opentelemetry/migration-to-v4).
