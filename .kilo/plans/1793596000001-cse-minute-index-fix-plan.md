# Implementation Plan: Fix `get_minute_index_data_cse()` for CSE Minute Index Data

## Overview

This plan covers end-to-end review, fixes, and verification of `get_minute_index_data_cse()` in the FastAPI service so CSE minute-level index data is correctly fetched, parsed, normalized, and saved to MySQL.

## Current State Summary

### `fastapi/services/dse_service.py:get_minute_index_data_cse()`
- Fetches homepage `https://www.cse.com.bd/` with browser-like headers, tries verify modes (bundle/True/False).
- Extracts CSRF token from `input[name=csrf_cse_token|_token|csrfmiddlewaretoken]` or `meta[name=csrf-token]` from home page soup.
- Calls `parse_minute_index_cse(post_url, csrf_token, session)` where `post_url = "https://www.cse.com.bd/home/graph_load/"`.
- Swallows all exceptions and returns `{}` on failure.

### `fastapi/utils/parser.py:parse_minute_index_cse()`
- POSTs to `post_url` for each index in `["CSE50", "CSE30", "CSCX", "CASPI", "CSI"]` with form data `{"selected_index": idx_name, "csrf_cse_token": csrf_token}` and AJAX headers.
- Tries to parse JSON; if response is not JSON, skips silently.
- Normalizes to dict mapping index name → list of `{"time": str, "index": str}` where `time_val = item.get('idx_time') or item.get('time') or item.get('idxTime')` and `idx_val = item.get('idx_capital_value') or item.get('index') or item.get('idxValue') or item.get('value')`.
- Returns aggregated dict; if no valid points collected, returns `{}`.

### Persistence
- `fastapi/models/repository.py:save_minute_idx_to_db(market, json_data)`:
  - Deletes all rows for market from `api_minute_data` (`DELETE FROM api_minute_data WHERE market = %s`), commits.
  - Inserts rows with `(market, name, time, index_val)` where `name` = index name key, `time` = `item.get("time")`, `index_val` = cleaned number extracted via regex `r'^\d+(\.\d+)?'` from `item.get("index")`.
  - Uses `executemany` and commits; on error rolls back in some paths? (has `print` but no `conn.rollback()` in except, closes cursor/conn in finally).
- Table: `api_minute_data` (market VARCHAR(3), name VARCHAR(10), time VARCHAR(8), index_val DECIMAL(12,5)) in `fastapi/models/db.py`.
- Trigger: periodic runner in `fastapi/main.py` calls `get_minute_index_data_cse()` every ~30s (via `periodic_runner`) and saves via `save_minute_idx_to_db("CSE", cse_minutes_index)`. Also endpoint `@app.get("/cse_minutes")` exists.

### Async path
- `fastapi/services/dse_service_async.py` has `_get_board_index_data_cse_sync()` using `get_soup(BASE_URL)` and `parse_board_index_cse()` (different function) - likely different endpoint/data than minute graph data. Not the same as `get_minute_index_data_cse()`.

## Issues to Investigate & Fix

### 1. HTTP/CSRF/Auth/SSL
- **CSRF token extraction**: Only looks for specific inputs/meta; cookies may be needed. Also session cookies from homepage GET may not be captured/used properly.
- **Headers**: `parse_minute_index_cse` sets AJAX headers but doesn't copy session cookies; `session.post` uses session cookies but if home GET failed or cookies not set, requests may fail.
- **SSL**: Uses bundle/True/False fallbacks in service but not in parser; parser uses `session.post` directly.
- **Request method/content-type**: Form data with `application/x-www-form-urlencoded`. May need different payloads/headers.
- **Verify modes**: Need consistent verify fallback in parser too.

### 2. Response format / endpoint behavior
- **Endpoint**: `https://www.cse.com.bd/home/graph_load/` - need to verify live response (JSON vs HTML vs error). May have changed.
- **Keys**: Parser expects list of dicts with `idx_time`/`time`/`idxTime` and `idx_capital_value`/`index`/`idxValue`/`value`. Live keys may differ.
- **Empty responses**: Parser returns `{}` silently on errors - makes debugging hard.

### 3. Parsing/Normalization
- **Time format**: Stored as VARCHAR(8) in DB. Need to ensure time is normalized to string (maybe HH:MM:SS or HH:MM). Parser does `str(time_val)` which may be fine if it's already a string.
- **Index values**: Parser takes string representation; `save_minute_idx_to_db` cleans with regex to extract number (removes commas etc). But parser stores `str(idx_val)`. Need to ensure consistent normalization.
- **Multiple index types**: Parser tries 5 indices (CSE50, CSE30, CSCX, CASPI, CSI). Need to confirm which ones CSE provides.
- **Data structure**: Parser returns `dict[name] = [items]`. Service returns it as-is. Main passes to `save_minute_idx_to_db("CSE", cse_minutes_index)`. Correct.

### 4. Database Persistence
- **Delete strategy**: Deletes all rows for market before insert - preserves only latest snapshot. OK if business logic expects replacement.
- **Column mapping**: `name` gets index name key, `time` gets `item.get("time")`, `index_val` gets cleaned number. Parser must provide `item.get("time")` and `item.get("index")` in the format expected.
- **Data types**: `time` VARCHAR(8), `index_val` DECIMAL(12,5). Parser stores `time` as `str(time_val)`, `index` as `str(idx_val)`. `save_minute_idx_to_db` cleans index but takes `item.get("time")` as-is.
- **Duplicates**: Delete-all-then-insert prevents duplicates for same run; multiple runs replace data.
- **Transactions**: No rollback in except block of `save_minute_idx_to_db` (unlike others) - should add for consistency.
- **Error handling**: Swallows errors silently in places.

### 5. Main loop integration
- Called every 30s, only saves if truthy. Errors logged. OK.

## Implementation Steps

### Step 1: Inspect live CSE response for minute index
- Test `https://www.cse.com.bd/home/graph_load/` with proper headers/cookies/CSRF
- Try different payloads, verify modes
- Capture actual JSON structure and keys

### Step 2: Fix `get_minute_index_data_cse()` in `services/dse_service.py`
- Improve CSRF extraction (check cookies, multiple sources)
- Set proper session headers
- Add better error logging
- Try multiple verify modes
- Ensure cookies from homepage are available

### Step 3: Fix `parse_minute_index_cse()` in `utils/parser.py`
- Add logging for each index request/response
- Try multiple payload formats
- Try JSON body if form data fails
- Handle different response formats (JSON array/object)
- Improve key extraction for time/index
- Add verify fallbacks
- Better error handling (don't silently skip everything)
- Ensure output format matches what `save_minute_idx_to_db` expects

### Step 4: Fix `save_minute_idx_to_db()` in `models/repository.py`
- Add proper transaction handling with rollback on error
- Improve logging
- Handle edge cases (empty data, malformed items)
- Ensure time/index normalization is robust

### Step 5: Test and verify
- Test with fixture or live data
- Test DB persistence
- Verify no duplicates
- Check all index types

## Validation Criteria
- `get_minute_index_data_cse()` returns non-empty dict with index names and time-series data
- `parse_minute_index_cse()` correctly parses actual CSE response
- `save_minute_idx_to_db()` inserts records into `api_minute_data`
- Data is queryable via DB
- Repeated runs don't create duplicates
- Timestamps and index values are properly formatted

## Files to Modify
- `fastapi/services/dse_service.py` - improve CSRF extraction, logging, error handling
- `fastapi/utils/parser.py` - fix `parse_minute_index_cse()` for current CSE API
- `fastapi/models/repository.py` - improve `save_minute_idx_to_db()` transaction handling

## Risks & Mitigations
- **CSE API changed**: May need different endpoint/payload/keys - will verify live
- **SSL issues**: Already have fallbacks
- **CSRF required**: Need proper token/cookie handling
- **Rate limiting**: May need delays between requests
