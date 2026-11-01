# Implementation Plan: CSE Share Price Parsing Fix

## Goal
Investigate `latest_share_price_cse()` data flow and produce technical spec at `docs/specs/cse_share_price_parsing_fix.md`. No source code changes.

## Scope
- Inspect `fastapi/services/dse_service.py::get_latest_share_price_cse` and `fastapi/utils/parser.py::parse_latest_share_price_cse`.
- Trace HTTP request → response → parsing → normalization → FastAPI response.
- Verify CSE data source (live network unavailable in this environment; rely on fixture `tests/fixtures/cse_current_price.html` and existing tests).
- Write spec document only.

## Key Findings
- `get_latest_share_price_cse()` uses `get_soup(BASE_URL, ca_bundle=CSE_CA_BUNDLE)` with `requests.get` (no retries, no headers, no status beyond 200 check, no content-type validation), unlike `_http_get` used elsewhere.
- `session.verify` globally set to CSE bundle but `get_soup` uses its own `requests.get`; okay.
- Parser relies on `table.row-border` and 11 columns; inserts `change_val` at index 7. Test expects 11 rows and keys.
- Live website unverifiable (transport error); root cause cannot be fully confirmed. Document missing evidence.

## Plan Steps
1. Read service + parser + tests + fixture (done).
2. Attempt live fetch (failed due to transport/SSL) — record as unverified.
3. Draft spec with all 15 sections, clearly separating confirmed vs unverified.
4. Save to `docs/specs/cse_share_price_parsing_fix.md`.
5. Call plan_exit.

## Risks
- Live site may have changed; spec must not assert unverified causes.
- CA bundle may be expired/missing; note as potential issue.

## Validation
- Spec file exists and contains required sections.
- No source code modified.
