---
name: kbb-flag
description: Looks up Kelley Blue Book private-party value for newly saved 4Runner listings and flags any priced more than 15% under KBB. Use after marketplace-scan, or when the user asks to check/value new listings against KBB.
---

# KBB Flag: Value New Listings

Step 2 of the 3-skill pipeline (`marketplace-scan` → **kbb-flag** →
`seller-outreach`). Values every newly-saved, not-yet-checked listing
against Kelley Blue Book private-party value and flags underpriced ones.

## Steps

1. Call `list_saved_listings` with `status: "new"` to get listings that
   haven't been valued yet.

2. For each one, call `lookup_kbb_value`:
   - `listing_id`: the listing's id
   - `year`, `make: "toyota"`, `model: "4runner"`, `trim` (from the saved
     listing)
   - `mileage`: from the saved listing if available
   - `zip`: the user's local ZIP, if known
   - `asking_price`: parse the numeric value out of the listing's price
   - `flag_threshold_pct`: **15** (the user's stated threshold — more than
     15% under KBB private-party value triggers a flag)

3. KBB scraping is fragile (KBB has no official API; this hits their public
   pages and can break or get blocked). If a lookup fails:
   - Say so plainly, don't fabricate a value.
   - Leave that listing's status as `new` so it gets retried next run, and
     mention it needs a manual KBB check.

4. After processing all new listings, call `list_saved_listings` with
   `flagged_only: true` and report the flagged ones to the user: title,
   price, KBB value, % under, location, mileage.

5. If the user wants the full pipeline, continue into `seller-outreach` for
   the newly flagged listings; otherwise stop and report.

## Notes

- KBB private-party value depends on condition; this uses whatever
  `condition` field Marketplace supplied, which is often just "Used" —
  treat the KBB figure as directional, not exact.
- Never mark a listing as flagged without an actual KBB figure — no
  guessing or estimating values.
