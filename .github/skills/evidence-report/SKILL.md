---
name: evidence-report
description: >-
  Writes the closing evidence block for a task — request, skills used, grounding (cited context ids or
  no historical grounding), changes, verification commands with exit codes, results and artifact
  paths — and validates it so no secret, personal data or uncited id leaks. Use whenever a task ends,
  a CI run needs a summary, or someone asks what was done and how it was proven. Not for merging test
  reports (merge-reports), explaining a failure (failure-rca), or security findings
  (security-findings-report).
---

# Evidence report

A claim without a command and an exit code is not evidence.

## Non-negotiables
- Never report a check that was not run; quote the exact command and its exit code after the final edit.
- Never inline raw traces, cookies, tokens, personal data, or URLs with query strings.
- Cite only context ids that were actually retrieved.

## Inputs and outputs
- **In:** commands run, files changed, context ids, artifact paths
- **Out:** the evidence block (below), optionally written to `.agents/out/evidence.md`

## Procedure
1. Collect exact commands, exit codes, changed files, and test counts.
2. Format the closing Evidence Block as shown below.
3. Validate with `node rag/cli.mjs guard check-output .agents/out/evidence.md --context <ids>`; fix anything blocked.
4. Append the block at the end of the final response.

## Verify
- `guard check-output` reports no block

## Format
```text
Request:       <one line>
Skills:        <primary-skill>[, <helper-skill>]
Grounding:     <context ids | no historical grounding>
Changes:       <file paths modified/created>
Verification:  <command> -> exit <code>
Results:       <passed/failed/flaky counts>; artifacts <path>
Risks:         <open risks, active waivers, follow-ups>
```

## Evidence
Add to the evidence block: (this skill produces the block). Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Every claim in the reply is backed by a line of the block.
