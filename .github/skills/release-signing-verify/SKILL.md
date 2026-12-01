---
name: release-signing-verify
description: >-
  Verifies pack integrity and release provenance before install or CI: immutable lock checks, MCP tool
  pins, skill security scan, and OPA policy checks backed by CODEOWNERS branch protection. Use
  whenever the pack is verified, installed or updated, CI starts, or someone asks whether the skills
  are genuine. Not for generating the SBOM (sbom-generation), npm signature or dependency pin audits
  (dependency-pin-audit), or approvals (approval-attestation).
---

# Pack integrity & provenance verification

Trust only dependencies, MCP schemas, and governance artifacts whose integrity is verified.

## Non-negotiables
- Never continue after a pin, signature, or skill-scan failure.
- Changes to workflows, hooks, policy, and T3/T4 configs require CODEOWNERS PR approval on protected branches.

## Inputs and outputs
- **In:** `package-lock.json`, `mcp.lock.json`, `.github/skills/`, `.github/workflows/*.yml`
- **Out:** verification pass/fail with findings

## Procedure
1. Run `npm run verify:pack` and `npm run test:pack`.
2. Run `node scripts/mcp-pin.mjs --check` and `node scripts/check-pins.mjs`.
3. Run `npm audit signatures` and verify PR approvals under `governance/approvals/`.

## Verify
- all verification commands exit 0

## Evidence
Add to the evidence block: checks run, lock/pin verification results. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Every pack script, MCP lock, skill file, and dependency signature is verified.
