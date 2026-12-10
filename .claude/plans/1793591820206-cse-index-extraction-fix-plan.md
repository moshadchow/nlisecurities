# Implementation Plan: Fix CSE Index Data Extraction Gap

## Goal
Fix the gap where `get_index_data_cse()` returns `[{}, {}]` on POST failures, causing `main.py` to call `save_market_idx_to_db()` which wipes `api_market_index` and writes NULLs to `api_market_info` with no index rows saved.

## Affected boundaries
- `fastapi/services/dse_service.py` (`get_index_data_cse()`)
- `fastapi/utils/parser.py` (`parse_index_summary_cse()`)
- `fastapi/main.py` (periodic runner and `/cse_index` endpoint)
- `fastapi/models/repository.py` (`save_market_idx_to_db()`)

## Root cause (confirmed)
- POSTs for per-index values fail silently (bad/missing CSRF, missing cookies, site changes) → parser only gets summary dicts possibly empty → returns `[{}, {}]` (truthy)
- Callers treat truthy result as "data exists" and save it
- Repository deletes old index rows before validating new data and only inserts items with `"index"` key; with no index items it inserts nothing but still wipes existing rows and writes market info with NULLs

## Implementation tasks (ordered)

### 1) Make parsing explicit about success/failure
- **File**: `fastapi/utils/parser.py` (`parse_index_summary_cse`)
- **Changes**:
  - Track `index_success_count` (how many index dicts appended with `"index"` key)
  - Track why POSTs fail (log status/content-type/exception summary) without leaking full HTML
  - If `index_success_count == 0`, return `[]` (or raise a specific exception) instead of returning `[{}, {}]`. Do not fabricate empty dicts as "valid" data.
  - Only append summary dicts (`trade`, `issue`) if they contain expected keys; still return them separately but callers must not treat summary-only as "index data".
- **Rationale**: Prevents truthy `[{}, {}]` from being passed downstream as valid index data.

### 2) Harden service layer to propagate/return clean failure
- **File**: `fastapi/services/dse_service.py` (`get_index_data_cse`)
- **Changes**:
  - Do not swallow all exceptions silently in a way that hides "no index data". On POST/parse failures, log CSRF presence (length only), home GET result, and number of index POST attempts.
  - If parser returns empty list or has no index entries, return `[]` explicitly.
  - Consider extracting cookies from home GET response and ensuring they are sent on POSTs (use same session; verify cookies are attached).
  - Improve CSRF extraction: also look in cookies (`XSRF-TOKEN`/`csrf_token`), meta tags, and common header names. If missing, log and still attempt but track failure.
- **Rationale**: Makes failures observable and ensures service returns `[]` when no index data obtained.

### 3) Guard persistence against empty/invalid data
- **File**: `fastapi/models/repository.py` (`save_market_idx_to_db`)
- **Changes**:
  - Validate input: count how many items have `"index"` key. If count == 0, **do not delete** `api_market_index` or `api_market_info`; log warning and return without modifying DB.
  - Only proceed with DELETE/INSERT if valid index data exists. Also validate summary dicts before writing market info.
- **Rationale**: Prevents wiping existing good data on failed scrapes (critical safety fix).

### 4) Update callers to handle failures correctly
- **File**: `fastapi/main.py`
- **Changes**:
  - In periodic runner and `/cse_index`: only call `save_market_idx_to_db` if result is non-empty AND contains at least one item with `"index"` key. If empty/invalid, log a clear message (e.g. "CSE index: no valid index data retrieved, skipping DB update") without treating as error that needs full stack trace.
  - Distinguish between "exception occurred" (log error with traceback) and "no data available" (log warning/info).
- **Rationale**: Corrects the truthiness check and improves observability.

### 5) Add observability and resilience
- **Files**: `fastapi/services/dse_service.py`, `fastapi/utils/parser.py`, `fastapi/main.py`
- **Changes**:
  - Log: home GET status/content-type, CSRF found (bool/length), number of POST attempts/successes, response statuses/content-types for failed POSTs.
  - Add timeouts/retries consistent with existing patterns.
  - Ensure session headers include realistic User-Agent and required AJAX headers; attach cookies from home GET.
- **Rationale**: Needed to diagnose live site changes quickly.

## Data flow (after fix)
1. `get_index_data_cse()` GETs home, extracts CSRF/cookies, calls parser
2. Parser scrapes summary (best effort), POSTs for each index with session+headers+CSRF; only appends dicts with `"index"` and valid index fields. If zero index dicts appended → returns `[]`
3. Service returns `[]` on failure; main checks for presence of items with `"index"` before saving
4. Repository validates and only deletes/inserts if valid index data exists; otherwise leaves existing data untouched and logs

## Failure modes & safeguards
- **Site structure changed**: summary scraping fails but POSTs may still work; if POSTs fail, return `[]` and don't wipe DB
- **CSRF missing/wrong**: logged, POSTs fail → `[]`, DB preserved
- **Network/TLS issues**: retries logged, failures return `[]`, DB preserved
- **Partial success**: only save if we got index data (or define policy - better to fail safe and not wipe)

## Validation plan
- **Unit tests** (update/add in `fastapi/tests/`): 
  - POSTs all fail → parser returns `[]`; service returns `[]`; repository not called to wipe
  - POSTs return non-dict/HTML → skipped, returns `[]` if no indices
  - Summary missing but indices present → returns indices only
  - Partial success (some indices fail) → behavior defined (save what we got? or require all 5? recommend saving what we got if >=1 valid; but must still not wipe on zero)
- **Integration (staging/live inspection)**:
  - Capture live home HTML, CSRF, cookies
  - Test POSTs with captured context to see actual response shape/status
  - Verify DB not wiped on failure
- **Smoke test**: run periodic job, check logs show clear messages, DB state unchanged on simulated failures

## Open questions (to resolve before implementation)
1. **Partial success policy**: If 3/5 index POSTs succeed, should we save those 3 (and skip wiping? no - need to replace all index rows for market) or treat as failure and preserve old data? Recommendation: treat as failure if below threshold (e.g. < 5) and preserve old data; or replace only if complete set obtained. Need to confirm business requirement.
2. **CSRF source**: Is it always in home HTML input or can it be cookie/header only now?
3. **POST response shape**: Did CSE change from dict to array/wrapped object? Need live inspection.
4. **Endpoint stability**: Is `/home/load__index_summary/` still correct or moved?
5. **Auth/session requirements**: Any new headers/cookies needed?

## Rollout notes
- Make defensive changes first (validation in repository + caller checks) - these are safe and prevent data loss even if scraping still fails
- Add logging next
- Then harden parser/service for current live site based on inspection
- Test with fixtures to ensure no regression
