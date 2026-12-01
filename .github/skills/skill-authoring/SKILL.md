---
name: skill-authoring
description: >-
  Writes one new narrow skill — kebab-case name, a description with Use whenever and Not for lines,
  required sections and trigger cases — and registers it in .agents/skills-catalog.json and AGENTS.md.
  Use whenever a capability has no owning skill, a skill does two jobs and must be split, or a skill
  description overlaps another skill and must be reworded, or someone asks to create a new skill,
  split a skill or reword a skill description. Not for routing to skills (skill-router), scanning
  skills for unsafe content (skill-scan), measuring routing accuracy (skill-routing-eval), or
  regenerating docs (docs-generation).
---

# Skill authoring

A skill does one job and says which jobs it is not for.

## Non-negotiables
- Frontmatter holds `name` and `description` only: no version, owner, metadata, or non-Copilot fields. Tier and default live in `.agents/skills-catalog.json`.
- Tool boundaries are enforced by `.github/agents/*.agent.md` and `.github/hooks/qa-governance.json`.
- New T3 and T4 skills are `default: off`.
- A skill never instructs the agent to fetch instructions from the network.

## Inputs and outputs
- **In:** the capability request; `.agents/skills-catalog.json` and `AGENTS.md`
- **Out:** `.github/skills/<name>/SKILL.md`, catalog entry, `AGENTS.md` routing row, and trigger cases

## Procedure
1. Confirm no existing skill owns the capability via `node scripts/check-skills.mjs`.
2. Pick the tier (`T0`-`T4`) matching the highest-impact action.
3. Write the sections: `Non-negotiables`, `Inputs and outputs`, `Procedure`, `Verify`, `Evidence`, `Definition of Done` (plus `Gate` for `T3`/`T4`).
4. Add entries to `.agents/skills-catalog.json`, `AGENTS.md`, and `tests/skills/trigger-cases.json`.
5. Run `node scripts/check-skills.mjs` and `node scripts/skill-scan.mjs`.

## Verify
- both checks exit 0 and trigger accuracy >= 95%

## Evidence
Add to the evidence block: skill name, tier, trigger accuracy. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- The skill is narrow, registered, scanned, trigger-tested, and PR-reviewed.
