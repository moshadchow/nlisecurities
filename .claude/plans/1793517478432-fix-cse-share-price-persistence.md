# Implementation Plan: Fix CSE Share Price Database Persistence Failure

**Created:** 2026-11-01  
**Target:** `fastapi/`  
**Issue:** CSE share prices are not being saved to `api_share_prices` table  

## Root Cause Analysis

### Primary Root Cause (Confirmed)
**Missing CSE CA bundle causes SSL verification failures that abort the entire CSE batch in the periodic runner.**

**Evidence:**
- `fastapi/services/dse_service.py:29` - `CSE_CA_BUNDLE = os.path.join(_BASE, "cse_ca_bundle.pem")` (gitignored, not present)
- `fastapi/services/dse_service.py:40` - Global `session.verify = CSE_CA_BUNDLE` for all CSE requests using the shared session
- `fastapi/services/dse_service.py:241,253` - `get_latest_share_price_cse()` and `get_ticker_data_cse()` call `get_soup(BASE_URL, ca_bundle=CSE_CA_BUNDLE)`
- `fastapi/main.py:66-84` - In `periodic_runner()`, CSE tasks run sequentially: index → ticker → minutes → share_price → news. Any exception in an earlier task aborts the entire try block and skips all subsequent CSE tasks.
- Comments in `dse_service.py:22-26` explicitly state: "CSE still requires its bundle" while DSE falls back to certifi if missing. Without the bundle, SSL verification will fail.

**Failure Flow:**
1. `periodic_runner()` calls `get_index_data_cse()` (line 66) → uses `session.get()` with `session.verify = CSE_CA_BUNDLE` (non-existent file) → SSL verification fails → exception thrown
2. Exception caught by `periodic_runner()` try/except (line 88-90) → logged, execution jumps to `await asyncio.sleep(30)` skipping lines 67-84
3. `get_latest_share_price_cse()` is never called, never parsed, never passed to `save_prices_to_db()` → no CSE records saved to `api_share_prices`

### Secondary Considerations
- **JS-rendered content:** `get_latest_share_price_cse()` uses `get_soup()` (simple HTTP request) while `get_soup_selenium()` exists but is unused. If CSE now serves the table via JavaScript, static HTML parsing would fail. However, the primary blocker (SSL) would prevent even reaching this point in the current codebase state.
- **Inconsistent SSL handling:** Different CSE functions use different approaches (shared session with verify set globally, or passing ca_bundle to get_soup). All would fail without the bundle.
- **Batch failure cascade:** The periodic runner has no per-task error isolation - a single failure kills all subsequent tasks in that market's batch.

## Implementation Plan

### Task 1: Fix SSL Verification for CSE Requests
**Goal:** Make CSE requests work without requiring a gitignored CA bundle file, similar to how DSE handles missing bundles.

**Files to modify:**
- `fastapi/services/dse_service.py`

**Changes needed:**

1. **Update CSE_CA_BUNDLE handling** (lines 28-29):
   - Check if bundle file exists, similar to `_dse_verify()` logic
   - If bundle missing, fall back to `True` (certifi/default verification) like DSE does
   - Add helper function `_cse_verify()` mirroring `_dse_verify()`

2. **Fix global session verification** (line 40):
   - Don't set `session.verify = CSE_CA_BUNDLE` directly to a potentially non-existent file path
   - Instead set it to the result of `_cse_verify()` or handle per-request
   - Or remove global setting and handle per-request like DSE does

3. **Update `get_soup()` usage pattern** (lines 241, 253):
   - When calling `get_soup()` for CSE, pass the result of `_cse_verify()` instead of raw `CSE_CA_BUNDLE` path
   - Or modify `get_soup()` to be more flexible

**Implementation details:**
```python
def _cse_verify(ca_bundle=None):
    bundle = ca_bundle if ca_bundle else CSE_CA_BUNDLE
    if bundle and os.path.exists(bundle):
        return bundle
    if ca_bundle:
        return bundle  # explicit request
    return True  # fallback to certifi like DSE
```

Then update:
- `session.verify = _cse_verify()` (line 40)
- `get_soup(BASE_URL, ca_bundle=_cse_verify())` for CSE calls

### Task 2: Make Periodic Runner Resilient to Individual Task Failures
**Goal:** Prevent one failing task from aborting the entire batch of market data collection.

**Files to modify:**
- `fastapi/main.py`

**Changes needed:**
- Wrap each task (or groups of related tasks) in its own try/except block
- Log failures per task without stopping execution of other tasks
- Ensure CSE share price can be attempted even if earlier CSE tasks fail
- Maintain the same overall structure but with granular error handling

**Implementation pattern:**
```python
# CSE tasks
try:
    cse_index_data = get_index_data_cse()
    if cse_index_data:
        save_market_idx_to_db("CSE", cse_index_data)
except Exception as e:
    print(f"CSE index error: {e}")

try:
    cse_ticker = get_ticker_data_cse()
    if cse_ticker:
        save_ticker_to_db("CSE", cse_ticker)
except Exception as e:
    print(f"CSE ticker error: {e}")

# ... etc for each task
```

This ensures `get_latest_share_price_cse()` will be attempted regardless of earlier CSE task failures.

### Task 3: Verify and Harden CSE Share Price Parsing (Defensive)
**Goal:** Make the parser more robust to handle potential changes in CSE website structure or missing elements.

**Files to modify:**
- `fastapi/utils/parser.py` (line 600-629)

**Changes needed:**
1. **Handle missing table gracefully:**
   - Check if `table` is None before using it
   - Raise a clear, informative exception
2. **Validate row structure:**
   - Already has some validation, but ensure change_val insertion doesn't break if row structure is unexpected
   - Check for minimum column count before processing
3. **Handle symbol extraction:**
   - Current code gets text from td; if anchor structure changes, ensure we still get the symbol

**Note:** This is defensive hardening. The primary fix is Tasks 1 & 2. Task 3 is precautionary based on the instruction to not assume website structure matches.

### Task 4: Verify Data Flow End-to-End
**Goal:** Ensure the fix addresses all stages of the data flow.

**Verification points:**
1. **HTTP Request:** CSE requests use proper SSL verification (with fallback)
2. **Response:** Handle cases where requests fail gracefully
3. **Parsing:** `parse_latest_share_price_cse()` correctly extracts data from table
4. **Normalization:** Data structure matches what `save_prices_to_db()` expects
5. **DB Session:** `save_prices_to_db()` uses proper connections, commits, rollback on error
6. **Insert/Update:** Deletes old CSE records and inserts new ones correctly
7. **Transaction Commit:** Commits after successful insertions

**Check `save_prices_to_db()` again (repository.py:160-213):**
- Correctly handles CSE by using `item.get("open")` for `closep` column
- Deletes existing CSE records before inserting new ones
- Commits at the end
- Has rollback on error
- Uses `executemany()` for efficiency

This logic looks correct - no issues found there.

## Testing Strategy

1. **Unit test parsing:** Existing tests in `tests/test_cse_parsers.py` should still pass
2. **Manual verification:** Test each component individually
3. **Integration test:** Run the periodic runner logic or call endpoints
4. **DB verification:** Check `api_share_prices` table for CSE records after fix

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| SSL fallback to certifi might not work if CSE requires specific bundle | High | Test against actual CSE endpoint or have bundle as backup option |
| Website structure changed (JS rendering) | High | If Task 1 & 2 don't fix it, may need to switch to Selenium (`get_soup_selenium`) for share price endpoint |
| Other CSE endpoints have same SSL issues | High | Fixing at the session/get_soup level addresses all CSE requests |
| Breaking DSE functionality | Medium | DSE already has fallback logic; changes are CSE-specific |

## Implementation Order

1. **Task 1 first** - Fix SSL verification (addresses root cause)
2. **Task 2 second** - Make runner resilient (prevents cascade failures and helps diagnose)
3. **Task 3 third** - Add defensive parsing (hardens against future changes)
4. **Test** - Verify fix works

## Success Criteria

- `get_latest_share_price_cse()` executes without SSL errors
- Data is parsed successfully from CSE response
- Records are inserted into `api_share_prices` table with `market='CSE'`
- Periodic runner continues processing even if individual tasks fail
- Existing DSE functionality remains unaffected
- All existing tests continue to pass
