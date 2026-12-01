# Authorized Security Testing Scopes

T4 security testing (`authorized-security-testing`) runs only when `QA_SCOPE_FILE` points to an unexpired scope JSON file in this directory whose target hosts are allowlisted non-production hosts in `.agents/qa.config.json`.
See `scope.example.json` for the required schema.
