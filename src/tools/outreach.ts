import { z } from "zod";
import { getListing, setOutreachDraft } from "../storage/listings-db.js";

export const draftSellerMessageSchema = {
  listing_id: z.string().describe("Flagged listing ID to draft an outreach message for"),
  target_price: z.number().describe("Target negotiation price in dollars"),
};

/**
 * Drafts an opening outreach message for a flagged listing. This tool never
 * sends anything — this server has no Facebook write/messaging capability by
 * design (see README limitations). The draft is stored against the listing
 * for a human to review, edit, and send manually.
 */
export function createDraftSellerMessageHandler() {
  return async (args: { listing_id: string; target_price: number }) => {
    const listing = getListing(args.listing_id);
    if (!listing) {
      return {
        content: [{ type: "text" as const, text: `Listing ${args.listing_id} not found.` }],
        isError: true,
      };
    }
    if (!listing.flagged) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Listing ${args.listing_id} is not flagged as undervalued. Run lookup_kbb_value first, or draft manually if you're sure.`,
          },
        ],
        isError: true,
      };
    }

    const draft =
      `Hi! Is your ${listing.year ?? ""} ${listing.title} still available? ` +
      `It looks like a great fit for what I'm after. Would you mind sharing why you're selling? ` +
      `I'm a serious, cash-ready buyer and could do $${args.target_price.toLocaleString()} if that works for you — happy to talk specifics.`;

    setOutreachDraft(args.listing_id, draft);

    return {
      content: [
        {
          type: "text" as const,
          text:
            `Draft message for "${listing.title}" (status set to draft_ready — nothing has been sent):\n\n` +
            `"${draft}"\n\n` +
            `This server cannot send Facebook messages. Review/edit the draft, then send it yourself via Messenger, ` +
            `and call update_listing_status once you've made contact.`,
        },
      ],
    };
  };
}
