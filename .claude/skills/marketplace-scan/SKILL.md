---
name: marketplace-scan
description: Daily Facebook Marketplace scan for used 2024-2026 4Runners in Underground color — searches, dedupes against saved listings, and saves new ones (price, mileage, year, trim, photos, location, seller) to the local database. Use when the user asks to run/check the morning 4Runner search, or wants new listings pulled in.
---

# Marketplace Scan: 2024-2026 4Runner (Underground)

Runs the daily search and persists new listings to the local database via the
`facebook-marketplace` MCP server. This is step 1 of a 3-skill pipeline:

1. **marketplace-scan** (this skill) — find & save new listings
2. **kbb-flag** — value each new listing against KBB and flag underpriced ones
3. **seller-outreach** — draft (never auto-send) negotiation messages for flagged listings

## Steps

1. Ensure a monitor exists for this search. If not already created, call
   `monitor_search` with:
   - `name`: `"4runner-underground"`
   - `query`: `"4Runner Underground"` (Toyota introduced "Underground" as a
     4Runner exterior color starting with the 2024 redesign — the query
     targets that color specifically)
   - `latitude`/`longitude`: the user's search location (ask if not already
     known/saved)
   - `radius_km`: reasonable local radius (default 80km unless told otherwise)
   - `min_price` / `max_price`: leave unset unless the user specifies

2. Call `check_monitors` with `monitor_name: "4runner-underground"` to pull
   new listings since the last run.

3. For each new listing returned:
   - Confirm it's actually a **2024, 2025, or 2026** model year 4Runner —
     Marketplace search is keyword-based and will return false positives
     (older 4Runners, unrelated "underground" listings). Check the title/year.
   - Pull full details with `get_listing` (mileage, trim, color, description,
     condition, photos, seller info) since the search result alone is often
     incomplete.
   - Call `save_listing` with everything you have: `id`, `title`, `price`,
     `mileage`, `year`, `trim`, `color`, `location`, `seller_name`,
     `seller_profile_url`, `url`, `description`, `condition`, `photos`.

4. Summarize for the user: how many new listings were found and saved, and
   how many were filtered out as false positives.

5. If the user wants the full pipeline, continue into the `kbb-flag` skill
   for the newly saved listings; otherwise stop here and report the count.

## Notes

- This MCP server only supports **macOS + Chrome with an active Facebook
  login** for authentication (cookie extraction from Keychain). It will fail
  in headless/Linux environments or when there's no logged-in Chrome session
  — report that plainly rather than guessing at results.
- Facebook rotates internal `doc_id` values on deploys; if searches start
  erroring, see the repo README's "Updating GraphQL Queries" section.
- This is intended to run once each morning. To automate the cadence, use
  the `loop` skill or a cron trigger pointed at this skill — it does not
  self-schedule.
