---
name: docs-generation
description: >-
  Keeps Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md and README.md synchronized with the
  64 skills in .github/skills/, AGENTS.md routing table, and .agents/skills-catalog.json so
  documentation never drifts from what ships. Use whenever skills, the catalogue, policies, hooks,
  or workflows change, or someone asks to update the setup guide. Not for writing skill content
  (skill-authoring), verifying pack integrity (release-signing-verify), or the evidence block of a
  task (evidence-report).
---

# Documentation maintenance

Documentation must match the committed codebase byte for command and path.

## Non-negotiables
- Never document unverified file paths, removed tools, or non-Microsoft LLM providers.
- Never embed `.env*`, `.auth/`, RAG indexes, or real secrets anywhere in documentation.

## Inputs and outputs
- **In:** `.github/skills/*/SKILL.md`, `.agents/skills-catalog.json`, `AGENTS.md`, `scripts/*.mjs`
- **Out:** updated `Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md` and `README.md`

## Procedure
1. Update the affected sections in `Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md` and `README.md` whenever skills, scripts, or workflows change.
2. Run `node scripts/check-skills.mjs` and `node scripts/secrets-scan.mjs` to verify skill count (64), routing alignment, and secret hygiene.

## Verify
- `node scripts/check-skills.mjs` exits 0
- `node scripts/secrets-scan.mjs` exits 0

## Evidence
Add to the evidence block: skill count, secrets-scan file count. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- The committed documentation matches the repository files and passes secret scanning.
