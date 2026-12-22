**What this proposes**

Hold v2 and investigate five release blockers. Deliver a three-page Spanish PDF and an offline TypeScript validator that checks explicit financial claims against paired API responses. Compare both versions on 120 scenarios before reconsidering release.

**How the existing system works, per this document**

The bot quotes transfers, provides payment links and routes customers to human agents. Its replies can contradict API results, and it can reuse expired links. The aggregate score improved even as financial accuracy, handoff and security declined.

**Findings**

- **Major · Lines 45–53.** The pilot requires five destinations but never names them or links to the list. The document also omits the rules for identifying eligible completion flows.
- **Major · Lines 99–106, 116–117.** The contract gives no example of a rejected quote or required error fields. A reader cannot distinguish an incomplete rejection from invalid input.
- **Major · Lines 105–106, 117.** Unsupported wording requires manual review, but the contract does not specify whether it returns `NO_CLAIM` or `UNVERIFIABLE`. This changes the exit code.
- **Nit · Lines 3, 7–8.** The document names Option A and supplied conversations without a reference to the original brief or transcripts.
