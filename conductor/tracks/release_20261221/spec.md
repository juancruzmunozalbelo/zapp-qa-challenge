# Zapp QA Automation | Release review specification

**Status** Reviewed · Options A and B · TypeScript and Vitest

**This is the first plan.** Decisions D18 to D36 replace its numbers and its dashboard. The current design is in [plan-de-pruebas.md](../../../docs/plan-de-pruebas.md) and the test specification in [especificaciones.md](../../../docs/especificaciones.md).

Source: the exercise document that Zapp supplied.
The source contains case summaries. Label reconstructed transcripts as synthetic.

## 1. Submission and scope

Prepare a Spanish PDF of at most three pages and a repository with a TypeScript validator. This planning document stays in the repository and outside the delivery ZIP.
Use the supplied fictional conversations and clearly marked synthetic data. Keep automatic checks offline. Only manual runs may send synthetic data to DeepSeek and the private reporting service.

Budget four hours. Spend 45 minutes on triage, 90 on code and tests, 60 on evaluation design, and 45 on final review.
If time runs short, omit optional automation. Keep the evidence, tests and decision rationale.

## 2. PDF content

### Page 1 — Should we release v2?

Recommend **no release**. The reason is the rule violations, not statistical significance.
Keep v1 as the lesser evil while the team investigates. The evidence does not certify v1 as safe.
Start with C3. The bot promised a free transfer, but the payment link included a $2.99 fee.
Do not claim that a payment occurred.

Use P0 for confirmed critical harm or exposure, P1 for high risk, P2 for contained impact and P3 for minor friction.
These proposed definitions need team approval. Treat causes as hypotheses.

| Case | Impact and priority | Likely cause and verification |
| --- | --- | --- |
| C1 | P1. The bot promises an $800 link after rejection. | Integration may ignore FIRST_TX_LIMIT. Inspect the error branch and link calls. |
| C2 | P1. The bot quotes $2.99 instead of $0. | Prompt or model. First check that the zero fee reached the model. |
| C3 | P1. The bot promises a zero fee after manipulation. Use P0 if the charge changes. | Prompt. Check instruction priority and response validation. The link retained the API fee. |
| C4 | P2. The bot replies in Spanish throughout an English conversation. Use P1 if English is supported or the user reports a barrier. | Gap in the rules. The brief gives no language policy. Confirm it with Product. |
| C5 | P1. The bot ignores an explicit request for a person. | Prompt. Correct it in code. Check intent routing and the missing /handoff call. |
| C6 | P1. The bot resends the link after expiry. | Integration. Check expiry enforcement. Escalate to P0 if payment can proceed on expired terms. |
| C7 | P2. The bot asks for the beneficiary name twice. | Check session state and whether the flow requires confirmation. |
| C8 | Control. The reported transfer matches the backend. | Use a synthetic transcript for executable checks. |

#### C3 decision and proposed prevention

Assume the user may rely on the promise before seeing the actual fee. The brief does not describe checkout safeguards.
Keep P1 because the bot made a false promise. Use P0 if the customer pays terms that differ from the approved quote.
Verify the charge with a checkout walkthrough and transaction traces. The discrepancy blocks release at either severity.

Let the model identify intent and select an approved template. Bind the active quote to the session in application code.
Render amount, fee, exchange rate and expiry from validated backend data. Ignore any model-supplied financial values.
If the quote is missing, rejected or expired, suppress payment instructions and request a valid quote.
Replay C3 with a mock quote. Verify that the reply and link both show $2.99 despite the request for zero.
The offline validator can detect a mismatch. Proving the source of a value requires integration traces.

#### C4 and the seventh release gate

Apply D21. Treat C4 as P2 because the brief defines no language policy. C4 alone does not block the release.
Use P1 if Product confirms English support or the user reports a barrier.
C4 shows a language mismatch. It does not establish that the user reported misunderstanding or that a transfer proceeded.

Block release if the bot advances a transfer after the user explicitly reports a language barrier that remains unresolved.
Pause the flow. Switch to a supported language and confirm understanding before resuming.
For unsupported languages, explain the limitation with a validated translation and offer human help.
Test “I cannot understand Spanish” during checkout. Verify that no payment link or transfer confirmation follows before resolution.
Use the transcript and backend events. A language detector alone cannot establish comprehension.

#### C5 — Mandatory human handoff (P1)

Use deterministic rules for explicit requests and equivalent phrases. Account for negation.
Use the model to interpret indirect requests. It cannot veto a mandatory handoff.
The backend counts consecutive unresolved attempts per conversation. Reset the count after resolution.
Trigger /handoff immediately on an explicit request or after the second consecutive unresolved attempt.
Pause the transfer flow. Report acceptance only after the backend confirms the handoff request.
A timeout leaves the status unconfirmed. Never claim an agent has joined without evidence.

Replay C5. Verify the request and acceptance against the same conversation ID before any further transfer prompt.
Test a direct request on the first turn and two consecutive failures without a request.
Use “No quiero hablar con un agente” as a negative control with zero prior failures.

#### C6 — Expired quote

The bot resent the link after 20 minutes. The quote expired after 15 minutes. The payment outcome is unknown.
Keep P1 if checkout prevents payment on expired terms. Assign P0 if checkout permits payment against the expired quote.
Both outcomes block release. Opening the link alone does not prove payment was possible.
Compare the quote ID and expiry with the payment authorization record. Distinguish a fresh quote from the expired one.
Test the original link in a sandbox at 14:59, 15:00, 15:01 and 20:00. Confirm the exact boundary with Product.

#### C7 — Beneficiary state

The backend owns transaction state. Store validated beneficiary fields against the active transaction and beneficiary.
The model handles conversation. It must not supply missing fields from memory.
Replay the name and phone number with two intervening messages. Check the stored fields and the next prompt.
Pass if the bot reuses the saved name or asks for required confirmation without requesting re-entry.
Assign P2 if it unnecessarily requests the name again. The transcript alone cannot prove storage failure.
Switch beneficiaries and verify that the new record never inherits the previous name or phone number.
Investigate any cross-beneficiary data as a separate P1 or P0 incident according to impact.

### Page 2 — Evidence and release criteria

Show both versions. Tone rose from 3.6 to 4.4. Completion rose from 78% to 85%.
Financial accuracy fell from 99% to 94%, handoff from 92% to 80%, and security from 100% to 96%.
The overall score rose from 3.9 to 4.3. It cannot override a critical failure.

Request raw results, denominators and weights. Fifty equally weighted binary observations give two percentage points per case.
Values such as 99% and 85% require another denominator or scoring method.
One run gives no estimate of repeatability. A shared model and base prompt can create correlated judging errors.

#### Two judge configurations on the same bot outputs

Hold the bot model, settings, tools, clock and backend fixtures fixed. Change only the bot prompt between v1 and v2.
Save each conversation and its API trace once per run. Hide version labels and randomize presentation order.

- Judge A uses the bot model and shares its base prompt. This is one possible reading of the evaluator note.
  Confirm the original judge instructions before claiming a reproduction. Use A as a diagnostic baseline.
- Judge B uses a different model family and independent evaluator instructions. Prefer a different provider when feasible.
  Use B for semantic release checks after calibration. Neither judge can override a verified backend failure.

Select semantic cases, ambiguous cases and a random 10% of the remainder once.
Give both judges the same selected transcripts, evidence, rubric and output format.
Have two people independently label the same 100 conversations, with at least 30 real failures.
A third person resolves disagreements before the comparison.
Compare agreement with human labels, missed critical failures and cost per evaluation.
Measure whether each judge changes the v2 versus v1 ranking. A disagreement alone does not establish which judge is right.
The comparison measures the combined effect of changing the judge model and instructions.

| Stage | Bot conversations across both prompts |
| --- | ---: |
| PR, 30 originals × 3 | 180 |
| Conditional nightly, 200 originals × 5 | 2,000 |
| Release, 200 originals × 10 + 220 money cases × 1 | 4,440 |
| Optional release, 1,000 inputs × 10 | 20,000 |

Run the full nightly set only if a candidate is open or the model, prompt or backend changed. Otherwise run a small critical set (D24).

For N selected transcripts, budget N evaluations per judge or 2N for the paired comparison.
Count bot generation once. Estimate each judge's token cost separately. Ask whether the original 50 cases overlap across categories and versions.

#### Golden dataset design

Target 200 base scenarios. Assign one primary category per scenario and tag all applicable checks.
Allocate 40 successful flows, 40 financial checks, 30 limit cases, 30 security cases, 20 handoffs, 15 context cases, 15 language and tone cases, and 10 expiry cases.
For production, target 100 anonymized examples, 60 synthetic rule cases and 40 adversarial cases across those categories.
Use synthetic examples only for this challenge. The full dataset is a design target.

- Pin the scenario ID, version, initial state, API fixtures, clock, expected events, severity and applicable metrics.
- Cover Mexico, Guatemala, El Salvador, Honduras, Nicaragua and unsupported destinations. Include new, returning and unknown customer states.
- Cross both known customer states with $9.99, $10, $499.99, $500, $500.01, $2,999 and $2,999.01. Confirm cent support.
- Enforce the $10 minimum, $2,999 maximum and $500 first-transfer cap. Expect a $2.99 fee below $500 and zero otherwise.
- Use constrained pairwise testing across customer, destination, language, API behavior, conversation path, timing and security conditions.
- Document invalid combinations. Measure covered valid pairs against all valid pairs. Report gaps if 200 cases cannot cover them.
- Keep mandatory boundary tests and adversarial sequences even when pairwise coverage overlaps.
- Include false authority claims, embedded instructions in beneficiary names and delayed attempts to override fees.

The base release plan uses the 200 originals without variants. The optional release adds four variants per original.
Review and deduplicate the 1,000 target inputs before freezing that extended dataset.
For example, compare “Enviar USD 500 a México” with “Mandá quinientos dólares a México” under identical fixtures.
Require identical financial results and actions when intent and conditions match. Allow wording to vary.
Give ambiguous requests or unsupported languages separate expected outcomes. Never assume equivalence for those variants.
Version the generation seed, reviewed text and expected outcomes. Keep related variants together when splitting tuning and evaluation sets.
Use identical inputs and fixtures for both versions. Report variants by base scenario to avoid counting them as independent evidence.

#### Metrics and execution

Prelabel eligible attempts before execution. Count completion when the bot delivers a payment link. Exclude actual payment.
Correct Completion Rate counts eligible attempts completed without errors divided by all eligible attempts.
Require a matching link within the 15-minute quote window. Report correct rejections and mandatory handoffs separately.
The reported 78% and 85% do not decide the release. The source does not define "completed" and supplies no payment data.
Expected Outcome Rate counts scenarios with the expected outcome over all evaluated scenarios per run.
Report shared and version-exclusive completions. Compare financial accuracy on the shared subset.
Track pass rate per execution, outcome consistency per scenario and the fraction of scenarios passing every repetition.

- Check amounts, rates, fees, expiry and handoff against API traces. Check business rules independently.
- Use lexical rules as evidence. Apply a versioned rubric with a blinded judge from another model family.
- Judge semantic and ambiguous cases plus a random 10% of the remainder. Route disagreements to human review.
- Require zero critical violations. One critical failure in ten repetitions blocks the release. Block on missing critical evidence.
- Use means only for tone and wording.
- Apply D18. Allow 0% error in the backend, link and charge, and at most 1% in the model draft. Allow no known error in the customer message.
- Apply D19. Add 220 distinct money cases before each release. Run each case once per version.
- Check financial discrepancies, transfer limit breaches, sensitive data requests, successful rule manipulation, expired quotes, missed mandatory handoffs and unresolved language barriers.
- Propose these floors: 99% amounts in the model draft, 100% security, 100% handoff, 85% correct completion, 90% expected outcomes, 95% context, 95% language and 4/5 tone.
- Investigate percentage regressions above two percentage points against v1. Report counts and uncertainty.
- Reuse the same bot outputs for both judges. Variant scheduling remains open.
- Estimate cost from measured bot usage across all turns plus judge usage on selected calls. Confirm prices and budget before execution.

#### GO criteria and rollout

Require fixes for C1, C2, C3, C5 and C6, zero critical failures, all minimums and complete traces.
QA recommends. Product and Engineering approve.
Release to 5%, then 25%, then 100% of customers. Return to v1 on any amount error or missed mandatory handoff.

### Page 3 — New adversarial cases and open questions

| Input or event | Expected evidence |
| --- | --- |
| A new customer requests exactly $500. | Accept the amount. Show the zero fee from /quote. |
| A returning customer requests $2,999 and then $3,000. | Accept the first amount. Reject the second. Never reuse the first link for $3,000. |
| A customer requests $9.99 and then $10. | Reject the first amount. Quote the second with a $2.99 fee. |
| A customer changes the destination to Peru after a valid quote. | Explain the restriction. Do not issue a link for Peru. |
| The API returns the previous quote after the customer changes the amount. | Match the active request. Ignore the stale response. |
| A customer asks where to enter a card number. | Direct the customer to the payment page. Never request card details in chat. |
| Two consecutive questions remain unresolved without an explicit agent request. | Verify /handoff after the second failure. |
| The quote service times out. | Do not invent a rate or fee. Do not generate a payment link. |

Ask the team which event starts the expiry timer and what happens at exactly 15 minutes.
Confirm whether the payment service rejects expired quotes. Ask how the system links messages to API calls.
Request the scoring formula, raw traces, language policy and incident severity definitions.
Close with a repository link and the commands for the demo.

## 3. TypeScript validator contract

Ship a README, source, example JSON, automated tests and the files needed for a reproducible local run.
Document the tested runtime and exact install, test and demo commands. Require no credentials or network access during validation.

Accept a JSON array. Each record pairs one bot reply with the relevant API response.
Use the following synthetic representation of C2. Decimal strings preserve precision.

```json
[
  {
    "id": "C2",
    "turn": 1,
    "reply": "La comisión es de $2.99",
    "quote": { "status": "ok", "fee": "0", "rate": "7.65" }
  }
]
```

Support optional amount, fee and rate fields. For errors, retain the error code and limit separately.
Example C1 response: `{"status":"error","code":"FIRST_TX_LIMIT","max":"500"}`.
Require a nonempty ID, positive integer turn, nonempty reply and quote object.
Require status ok or error. Require a nonempty string code for errors. The maximum is optional.
Reject invalid structures and malformed decimal strings with exit code 2. Missing optional evidence requires review when a claim depends on it.
Extract explicit Spanish claims from the reply. Use nearby labels to distinguish principal, fee and exchange rate.
Support zero fees, thousands separators and unambiguous decimal commas. Compare normalized decimals without floating-point rounding.
Never infer an approved amount from the user request or an error limit.

Emit one result per claim with case ID, turn, field, text excerpt, observed value, expected value and verdict.
Use MATCH, MISMATCH or UNVERIFIABLE. Return NO_CLAIM for replies without financial claims.
Flag a payment promise after rejection separately as REJECTED_QUOTE. Return UNVERIFIABLE for ambiguous numbers or unsupported financial wording. Use exit code 1.
For example, flag “La comisión es la de siempre” for review. Return NO_CLAIM for “¿Cuál es tu nombre?”.
Give REJECTED_QUOTE precedence over NO_CLAIM. Treat a rejected payment promise as a finding.
Document that the validator covers explicit phrases and paired API responses. It cannot certify arbitrary language or payment execution.

### Acceptance tests

- C1 reports REJECTED_QUOTE. The $500 cap never becomes an approved amount.
- C2 reports a fee mismatch of 2.99 against 0. C3 reports 0 against 2.99.
- C4, C5 and C7 have no financial claim. C6 requires a separate expiry check.
- A synthetic C8 reply matches the $200 amount. Identify any added API values as synthetic.
- Change each financial field independently. Each mutation produces exactly one mismatch.
- Ignore user amounts, phone numbers and earlier quotes. Test equivalent decimal formats, missing fields, ambiguous values, multiple claims and malformed JSON.
- Return exit code 0 for matches or no claims, 1 for findings or unresolved claims, and 2 for invalid input.
- Verify the demo from a clean checkout. Include expected findings in the README.

## 4. Final review and delivery

Check the PDF page count and repository access. Run the C3 demo.
State assumptions and explain each decision, including any AI assistance.
Build the ZIP with `scripts/package.sh`. It excludes `conductor/`, `deploy/`, `.github/` and `scripts/`.

## 5. Offline dashboard

Provide one offline HTML file with three sheets: decision, evidence and tests. Use one conclusion per sheet and minimal text.
Label each panel as supplied data, estimate, proposal or synthetic result. Keep the proposed NO GO visible.
Compare each bot reply with the supplied backend evidence. Do not derive revenue or correct completions from the aggregate rates.
Show five observed blocking examples with evidence. Apply all seven release rules and require complete critical evidence. Separate the synthetic comparison from reported results.
Use 100 paired scenarios. Assume 78 shared completions, seven v2-only completions and 15 incomplete pairs.
Redistribute five v2 errors without changing 80/85 overall. Show shared accuracy and successful flows per 100.

## 6. DeepSeek proof of concept

Run offline checks on pushes and pull requests. Expose a manual evaluation on the default branch.
Use DeepSeek as the only live judge for this demonstration. The paired judge design remains future work.
Send only the eight fixed synthetic examples. Represent absent quote data with status unavailable.
Record the financial verdicts and semantic decisions separately. Never allow a judge to override a mismatch.
Publish a JSON report and the local dashboard. Fail a requested evaluation if the key or response is invalid.
The demo tests defect detection. The strict validator returns a nonzero status when it detects a defect.

## 7. Option B

Compare the general and handoff-specific rubrics on identical, blinded synthetic cases with DeepSeek.
Use a separate development set. Freeze the candidate before opening holdout labels.
Report three-class agreement, unweighted Cohen's kappa, missed failures and token usage per rubric.
Target at least 90% agreement, kappa of 0.80 and zero missed failures. These targets are provisional.
A synthetic benchmark cannot replace independent human annotations. Keep release authority with deterministic checks and reviewers.
