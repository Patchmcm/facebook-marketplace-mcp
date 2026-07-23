import { z } from "zod";
import { lookupKbbPrivatePartyValue } from "../kbb/scraper.js";
import { getListing, setKbbValue } from "../storage/listings-db.js";

export const lookupKbbValueSchema = {
  listing_id: z.string().describe("Saved listing ID to attach the KBB value to"),
  year: z.number().describe("Vehicle model year"),
  make: z.string().describe("Vehicle make, e.g. 'toyota'"),
  model: z.string().describe("Vehicle model, e.g. '4runner'"),
  trim: z.string().optional().describe("Trim level"),
  mileage: z.number().optional().describe("Mileage"),
  zip: z.string().optional().describe("ZIP code for regional pricing"),
  asking_price: z.number().describe("Listing's asking price in dollars, used to compute % under KBB"),
  flag_threshold_pct: z
    .number()
    .default(15)
    .describe("Flag if asking price is more than this % under KBB private party value"),
};

export function createLookupKbbValueHandler() {
  return async (args: {
    listing_id: string;
    year: number;
    make: string;
    model: string;
    trim?: string;
    mileage?: number;
    zip?: string;
    asking_price: number;
    flag_threshold_pct: number;
  }) => {
    const listing = getListing(args.listing_id);
    if (!listing) {
      return {
        content: [
          { type: "text" as const, text: `Listing ${args.listing_id} not found. Save it with save_listing first.` },
        ],
        isError: true,
      };
    }

    try {
      const { privatePartyValue, sourceUrl } = await lookupKbbPrivatePartyValue({
        year: args.year,
        make: args.make,
        model: args.model,
        trim: args.trim,
        mileage: args.mileage,
        zip: args.zip,
      });

      const pctUnder =
        ((privatePartyValue - args.asking_price) / privatePartyValue) * 100;
      const flagged = pctUnder > args.flag_threshold_pct;

      setKbbValue(args.listing_id, privatePartyValue, pctUnder, flagged);

      return {
        content: [
          {
            type: "text" as const,
            text:
              `KBB private party value: $${privatePartyValue.toLocaleString()} (source: ${sourceUrl})\n` +
              `Asking price: $${args.asking_price.toLocaleString()}\n` +
              `${pctUnder >= 0 ? `${pctUnder.toFixed(1)}% under` : `${Math.abs(pctUnder).toFixed(1)}% over`} KBB value.\n` +
              `${flagged ? `🚩 FLAGGED — more than ${args.flag_threshold_pct}% under KBB.` : "Not flagged."}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `KBB lookup failed: ${error instanceof Error ? error.message : String(error)}. This listing needs a manual KBB check.`,
          },
        ],
        isError: true,
      };
    }
  };
}
