# Spec-driven development

Use [Google Conductor](https://github.com/gemini-cli-extensions/conductor) for each track.

1. Open an issue. Record the problem, evidence and acceptance criteria.
2. Update the track specification and plan. Link each decision to its issue and state the trade-off.
3. Give an independent Goldfish reviewer the specification. Save the report and record each disposition in the issue.
4. Confirm the scope before implementation. Mark the active task with [~].
5. Write a failing Vitest test. Make it pass. Refactor and run the suite again.
6. Link the commit to the issue. Mark the task with [x] and record the commit in the plan.
7. Verify the phase and record evidence in GitHub. Close the issue after its acceptance criteria pass.
8. Update the registry and metadata when the track finishes. Keep delivery separate from repository work.

When a decision changes, append a superseding entry. Retain the original rationale.
