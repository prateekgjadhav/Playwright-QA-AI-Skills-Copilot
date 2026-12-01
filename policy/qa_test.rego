package qa_test

import rego.v1

import data.qa

base := {
	"now": "2026-11-19T00:00:00Z",
	"config": {
		"environments": [{"name": "staging", "owner": "team:qa", "ticket": "QA-1", "dataClass": "internal", "hosts": ["staging.shop.example.test"], "reviewBy": "2026-12-31"}],
		"skills": {"enabled": []},
		"gates": {"knowledgeWrite": "ask"},
		"telemetry": {"captureContent": false},
		"ai": {"provider": "azure-openai"},
	},
	"catalog": {"authorized-security-testing": {"tier": "T4", "default": "off", "category": "SecTest"}},
	"waivers": [],
	"quarantine": [],
	"approvals": [{"file": "governance/approvals/A-1.json", "id": "A-1", "action": "enable-skill", "subject": "authorized-security-testing", "requester": "alice", "approver": "bob", "expires": "2027-01-01T00:00:00Z"}],
}

waiver := {"id": "WV-1", "rule": "qa/no-hard-wait", "path": "tests/e2e/x.spec.ts", "reason": "vendor widget", "ticket": "QA-2", "owner": "alice", "approver": "bob", "created": "2026-11-01T00:00:00Z", "expires": "2027-01-01T00:00:00Z", "approval": "governance/approvals/A-1.json"}

with_env(e) := object.union(base, {"config": object.union(base.config, {"environments": [object.union(base.config.environments[0], e)]})})

denied(inp, fragment) if {
	d := qa.deny with input as inp
	some m in d
	contains(m, fragment)
}

test_clean_input_complies if {
	d := qa.deny with input as base
	count(d) == 0
}

test_production_host_denied if denied(with_env({"hosts": ["prod.shop.example.test"]}), "production")

test_missing_owner_denied if denied(with_env({"owner": ""}), "owner is missing")

test_past_review_denied if denied(with_env({"reviewBy": "2026-01-01"}), "has passed")

test_valid_waiver_complies if {
	d := qa.deny with input as object.union(base, {"waivers": [waiver]})
	count(d) == 0
}

test_self_approved_waiver_denied if denied(object.union(base, {"waivers": [object.union(waiver, {"approver": "alice"})]}), "self-approved")

test_long_waiver_denied if denied(object.union(base, {"waivers": [object.union(waiver, {"expires": "2027-06-01T00:00:00Z"})]}), "more than 90 days")

test_p0_quarantine_denied if denied(object.union(base, {"quarantine": [{"id": "Q-1", "test": "login @P0", "tags": ["@P0"], "owner": "alice", "ticket": "T", "added": "2026-11-15T00:00:00Z", "expires": "2026-11-20T00:00:00Z", "approval": "governance/approvals/A-1.json"}]}), "@P0")

test_non_microsoft_ai_denied if denied(object.union(base, {"config": object.union(base.config, {"ai": {"provider": "anthropic"}})}), "azure-openai")
