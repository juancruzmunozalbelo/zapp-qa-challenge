# Release assessment plan

## Phase 1 — Scope and review

- [x] Define the release recommendation and acceptance criteria.
- [x] Run the independent EGM comprehension review.
- [x] Confirm the revised scope and record any design critique.

## Phase 2 — Offline validator

- [x] Pin Node.js, TypeScript and Vitest. Add a lockfile.
- [x] Write failing tests for C1–C8 and the mutation cases.
- [x] Implement input validation, extraction and comparison. Verify each case.
- [x] Test CLI output and exit codes. Run the suite in GitHub Actions.
- [x] Verify the README demo from a clean checkout.

Verified 33 tests on a clean checkout. The CI reports matched the local reports.

- [x] Test the optional DeepSeek judge with mocked responses.
- [x] Verify a live DeepSeek run with eight synthetic cases.

## Phase 3 — Decision and delivery

- [x] Draft the Spanish PDF. Check claims against the case evidence.
- [x] Verify the three-page limit and run the C3 demo.
- [x] Test the standalone ZIP without repository access. Record the decision.

Use Langfuse Community for synthetic reports.

## Offline demonstration

- [x] Separate the reported metrics from the paired simulation.
- [x] Verify the fixed denominator and both slider extremes in desktop and mobile layouts.

## Option B · Handoff evaluation

- [x] Freeze the rubric, blind synthetic labels and compare two runs. See the [report](../../../judge/README.md).
- [ ] Validate against 100 conversations labeled by two people before using the judge for release decisions (D26).

## Review disposition

An independent design review compared the PDF with the spec.
The reviewer agreed with the hold decision and the metric definitions.
We accepted both findings. Sections 1 and 5 now distinguish manual service calls and general release rules.
The earlier comprehension findings have explicit resolutions in the spec.
See the source link, destination list, eligibility definition, rejected quote contract and UNVERIFIABLE exit code.
The current design uses the 200 cases in `fixtures/dataset.json` (D31). The 120-case proposal and the 220 extra money cases are obsolete.

## Private deployment

- [x] Check authentication and compare the protected HTML with the local dashboard.
- [x] Verify one manual run. Langfuse added ten traces and twelve scores.

## Decision alignment (D21 to D28)

- [x] Align the specification with the closed decisions on severity, causes, runs, labels and rollout.
- [x] Shorten the README and move the private deployment notes to `deploy/README.md`.
- [x] Add `scripts/package.sh` for the delivery ZIP.
- [ ] Integrate the replay, the OKF bundle and the PDF source. Then check the README links and build the final ZIP.
