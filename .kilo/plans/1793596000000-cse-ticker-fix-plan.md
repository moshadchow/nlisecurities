# Plan: Fix CSE Ticker Data Extraction and Persistence

## Goal
Ensure `get_ticker_data_cse()` successfully fetches, parses, and saves CSE ticker data to the database end-to-end.

## Current State
- Function: `fastapi/services/dse_service.py:375-405`
- Parser: `fastapi/utils/parser.py:764-807` (`parse_ticker_data_cse`)
- Caller: `fastapi/main.py:350-359` (`/cse_ticker` endpoint calls `get_ticker_data_cse()`, saves via `save_ticker_to_db("CSE", data)`)
- Persistence: `fastapi/models/repository.py:330-371` (`save_ticker_to_db`) deletes all rows for market and inserts new rows
- Test: `fastapi/tests/test_cse_parsers.py:107-115` passes with fixture `cse_ticker2.html`

## Issues to investigate/fix
1. **Data source/endpoint**: Uses `https://www.cse.com.bd/ticker2.php`. Need to verify current structure/response. Parser expects `td.priceticker`, symbol in `a.ticker-link`, price in `.trdPrice`, change/percent in fonts, arrow from next `td img` alt.
2. **Network/SSL/headers**: Uses `get_soup()` with CA bundle; falls back to plain requests then selenium. May fail on TLS/headers. Need better headers/session/cookie handling like we did for index.
3. **Parsing robustness**: Parser is brittle to DOM changes. Need defensive parsing, handle missing elements, normalize values.
4. **Error handling**: Function returns `[]` on all failures silently. Caller saves only if truthy. Need logging.
5. **DB persistence**: Mapping looks correct (inst, price, change, percent, arrow). Need to ensure data shape matches.

## Plan
1. **Inspect live behavior** - Check endpoint, headers, response. Add logging to service.
2. **Harden service layer** (`fastapi/services/dse_service.py`): Use session with headers, retries, verify fallbacks, better error logging. Try to get cookies from home if needed.
3. **Harden parser** (`fastapi/utils/parser.py`): Make parsing more robust - try multiple selector strategies, handle different structures, normalize values.
4. **Harden caller/persistence**: Add validation/logging in main and ensure repo handles data correctly.
5. **Test**: Verify with fixture still passes, test against live if possible.

## Implementation
- Update `get_ticker_data_cse()` to use session with headers, better error handling, try alternative endpoints if needed
- Update `parse_ticker_data_cse()` to be more defensive and handle variations
- Add logging throughout

Let us start implementing.
