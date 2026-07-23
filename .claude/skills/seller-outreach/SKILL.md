---
name: seller-outreach
description: Drafts (never auto-sends) an opening message for each newly-flagged undervalued 4Runner listing, asking availability and reason for selling, opening negotiation toward the target price. Use after kbb-flag, or when the user asks to draft/prep outreach for flagged listings.
---

# Seller Outreach: Draft Negotiation Messages

Step 3 of the 3-skill pipeline (`marketplace-scan` → `kbb-flag` →
**seller-outreach**). Drafts a first-contact message for each flagged
listing that doesn't have one yet.

**This skill never sends anything.** The `facebook-marketplace` MCP server
has no message-sending capability by design — it's read-only against
Facebook's API. Every draft here is for the user to review and send
themselves, then log via `update_listing_status`.

## Steps

1. Call `list_saved_listings` with `flagged_only: true` to get candidates.
   Skip any whose status is already `draft_ready`, `contacted`, `declined`,
   or `skipped` — those have already been handled.

2. For each remaining flagged listing, call `draft_seller_message`:
   - `listing_id`: the listing's id
   - `target_price`: **45000** (the user's stated negotiation target),
     unless the user has specified a different target for this run

3. Present every draft to the user together with the listing summary (price,
   KBB value, %-under, mileage, location, seller name, link) — do not send
   or imply anything has been sent. Ask the user to review before sending.

4. Once the user tells you they've sent a message (or a seller has
   responded), call `update_listing_status` to record it: `"contacted"`,
   `"declined"`, `"negotiating"`, or `"deal"` as appropriate.

5. Only interrupt the user proactively for:
   - A listing where the seller has said yes / accepted a price
   - A judgment call the automation can't make (e.g. conflicting info,
     a below-threshold counteroffer close to $45,000, something that looks
     like a scam listing)

   Routine "no new flagged listings today" runs don't need a ping.

## Notes

- Never claim a message was sent — only the user can do that from their own
  Facebook account. This skill's job ends at producing a draft.
- If the user later wants actual auto-send capability, that requires adding
  a real write/messaging tool to this MCP server (reverse-engineering
  Facebook Messenger's GraphQL calls) — a separate, higher-risk piece of
  work with real account-ban exposure. Don't build or suggest workarounds
  for this without the user explicitly asking for it.
