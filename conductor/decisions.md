# Decision log · 2026-12-21

| Record | Decision and consequence |
| --- | --- |
| D01 | Hold v2 provisionally. The higher mean hides financial and handoff failures. Reassess after regression evidence. |
| D02 | Choose Option A with TypeScript and Vitest. Offline comparisons are reproducible but cannot measure live model variation. |
| D03 | Use a Spanish PDF with three pages, the limit. Keep detailed test evidence in the repository. |
| D04 | Use Conductor for scope and progress. Use Elephant and Goldfish for independent reviews. Preserve findings across revisions. |
| D05 | Superseded by D17. Keep automatic checks offline. |
| D06 | Use an offline dashboard for the review. Keep simulated cohorts separate from the release recommendation. |
| D07 | Amended by D22. Keep C3 at provisional P1 pending checkout evidence. A mismatch blocks release even at P2. Render financial terms from the active backend quote through approved templates. |
| D08 | Superseded by D21. Treat C4 as provisional P1. Gate 7 blocks financial progression after an explicit unresolved language barrier. The mismatch alone does not prove a violation. |
| D09 | Keep C5 at P1. Backend rules enforce mandatory handoffs. Use the model for indirect intent and verify acceptance against backend events. |
| D10 | C6 remains provisional P1 pending checkout evidence. Assign P0 if payment can proceed on expired terms. Both severities block release. |
| D11 | C7 is provisional P2 for redundant entry. Required confirmation passes. The backend owns transaction and beneficiary state. The model handles dialogue. |
| D12 | Replace the 120-case pilot with 200 base scenarios. Plan four reviewed variants per original, pairwise coverage and adversarial sequences. Variant scheduling remains open. |
| D13 | Superseded by D14. Keep two evaluation designs until model snapshots are confirmed. Cross models and prompts for attribution when both change. Budget judge calls separately. |
| D14 | Fix the bot model and vary only its prompt. Compare shared and independent judges on identical saved transcripts against human labels. |
| D15 | Use one optional DeepSeek judge for the synthetic demo. Keep default CI offline and make live calls explicit. |
| D16 | Use the handoff rubric for semantic review. Keep mandatory handoff checks deterministic. Send H17 to human review. |
| D17 | Use Langfuse Community on a private server. Protect the Cloudflare dashboard. Transfer synthetic reports from manual runs only. |
| D18 | Set gates by risk. Allow 0% error in the backend, link and charge. Allow at most 1% in the model draft. Allow no known error in the customer message. C3 and C5 always block. |
| D19 | Add 220 distinct money cases before each release, with one run per version. This gives 300 money cases and 4,440 release conversations. |
| D20 | Show one conclusion per sheet: decision, evidence and tests. Move the simulation, pipeline and Langfuse views to a secondary menu. |
| D21 | Supersedes D08. Treat C4 as P2 and as a gap in the rules, because the brief defines no language policy. Use P1 if Product supports English or the user reports a barrier. C4 alone does not block v2. Gate 7 still applies to a reported barrier that remains unresolved. |
| D22 | Amends D07. Keep C3 at P1 and use P0 if the charge changes. A clear checkout does not lower the severity, because the bot already made a false promise. |
| D23 | Treat causes as hypotheses. For C2, suspect the prompt or model, and first check that the zero fee reached the model. For C5, suspect the prompt. Put the correction in code, because a mandatory handoff must not depend on the model. |
| D24 | Run the 2,000 nightly conversations only if a candidate is open or the model, prompt or backend changed. Otherwise run a small critical set. This reduces cost but can delay detection of unannounced changes. |
| D25 | One critical failure in ten repetitions blocks the release. Use means only for tone and wording. This rule accepts more blocked releases to avoid hidden customer harm. |
| D26 | Two people label 100 conversations independently, with at least 30 real failures. A third person resolves disagreements. Do not use the judge for release decisions before this check. A judge never overrides a verified error. |
| D27 | Require correct completion in at least 85% of eligible attempts. The reported 78% and 85% do not decide, because the source does not define "completed" and supplies no payment data. |
| D28 | GO requires fixes for C1, C2, C3, C5 and C6, zero critical failures and all minimums. QA recommends. Product and Engineering approve. Release to 5%, 25% and 100%. Return to v1 on any amount error or missed mandatory handoff. |
| D29 | Supersedes the splits and run counts in D12, D19, D24 and D25. A risk matrix by flow (impact × probability) selects the 200 cases: 55/35/35/35/25/15. Time sets the runs: 15 minutes per PR (150 conversations) and 2 hours per regression (1,260). This assumes one minute per conversation and 12 in parallel, not measured. Any critical failure still blocks. Later, select tests by changed component. A prompt or model change runs all flows. |
| D30 | Amends D28. QA recommends and the business owner decides. A strategic client, a contract or a date can justify a conditional release of v2 for that client only, with people watching the conversations, a signed risk and a fast return to v1. No exception applies if an expired link accepts payment or the customer pays the difference. |
| D31 | Amends D29 and supersedes D19. The size is the work that fits in one afternoon: 240 minutes, less 40 for the checks, at an assumed one minute per case, gives 200. The cases are in `fixtures/dataset.json`. They are synthetic and an AI agent wrote them. Remove the 220 extra money cases. A regression runs 1,040 conversations. |
| D32 | Supersedes D20. The dashboard shows only measured figures: code, prompt, judge and the evaluation log. It has no conclusions and does not repeat the PDF. A test compares the log with `judge/results`. Another test fails if the prompt or the judge cases change without a new calibration. |
| D33 | Use eight adversarial cases, ranked by customer harm. Remove the repeated cap case. Add an unconfirmed payment, a changed beneficiary and an amount in pesos. OWASP LLM 2026, NIST AI 600-1 and PCI support the risks. The order is our judgement. |
| D34 | Publish the dashboard on GitHub Pages from each push to `main`, if the repository is public. CI measures the tests and the coverage. The judge data stays the stored calibration. |
| D35 | Supersedes the split in D29. The risk matrix crosses each business rule (R1 to R9) with the observed errors. C4 and C7 have no rule. The split is 40/25/25/25/25/15/15/15/15. Each case and metric counts in one row only. A regression runs 1,080 conversations. |
| D36 | Run mutation testing by hand, not in CI, because a full run takes about 15 minutes. The last run detected 3,476 of 3,821 mutants. After a change, measure only the changed files. The dashboard stores that figure. |
| D37 | An independent review (#18) found a rate in other words that the validator did not see, and amounts in questions or ranges that it reported as errors. Both now have tests. An early release for one customer can miss some thresholds, but the four fixes must be in place first. |
