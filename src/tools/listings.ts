import { z } from "zod";
import {
  upsertListing,
  listListings,
  getListing,
  setStatus,
} from "../storage/listings-db.js";

export const saveListingSchema = {
  id: z.string().describe("Marketplace listing ID"),
  title: z.string().describe("Listing title"),
  price: z.string().describe("Listing price as shown (e.g. '$42,500')"),
  mileage: z.string().optional().describe("Mileage if known (e.g. '38,000 mi')"),
  year: z.number().optional().describe("Vehicle model year"),
  trim: z.string().optional().describe("Trim level (e.g. 'TRD Off-Road')"),
  color: z.string().optional().describe("Exterior color"),
  location: z.string().describe("Listing location"),
  seller_name: z.string().describe("Seller display name"),
  seller_profile_url: z.string().optional().describe("Seller Facebook profile URL"),
  url: z.string().describe("Listing URL"),
  description: z.string().optional().describe("Listing description text"),
  condition: z.string().optional().describe("Listed condition"),
  photos: z.array(z.string()).default([]).describe("Photo URLs"),
};

export const listSavedListingsSchema = {
  flagged_only: z.boolean().default(false).describe("Only return flagged (undervalued) listings"),
  status: z.string().optional().describe("Filter by status (new, kbb_checked, draft_ready, contacted, etc.)"),
};

export const updateListingStatusSchema = {
  id: z.string().describe("Listing ID"),
  status: z.string().describe("New status, e.g. 'contacted', 'declined', 'skipped'"),
};

export function createSaveListingHandler() {
  return async (args: {
    id: string;
    title: string;
    price: string;
    mileage?: string;
    year?: number;
    trim?: string;
    color?: string;
    location: string;
    seller_name: string;
    seller_profile_url?: string;
    url: string;
    description?: string;
    condition?: string;
    photos: string[];
  }) => {
    const { listing, isNew } = upsertListing({
      id: args.id,
      title: args.title,
      price: args.price,
      mileage: args.mileage ?? null,
      year: args.year ?? null,
      trim: args.trim ?? null,
      color: args.color ?? null,
      location: args.location,
      sellerName: args.seller_name,
      sellerProfileUrl: args.seller_profile_url ?? null,
      url: args.url,
      description: args.description ?? null,
      condition: args.condition ?? null,
      photos: args.photos,
    });

    return {
      content: [
        {
          type: "text" as const,
          text: `${isNew ? "Saved new listing" : "Updated existing listing"}: ${listing.title} (${listing.id})`,
        },
      ],
    };
  };
}

export function createListSavedListingsHandler() {
  return async (args: { flagged_only: boolean; status?: string }) => {
    const listings = listListings({
      flaggedOnly: args.flagged_only,
      status: args.status,
    });

    if (listings.length === 0) {
      return {
        content: [{ type: "text" as const, text: "No listings found matching filter." }],
      };
    }

    const summary = listings
      .map((l) => {
        const kbbLine =
          l.kbbValue != null
            ? `\n   KBB: $${l.kbbValue.toLocaleString()} (${l.pctUnderKbb?.toFixed(1)}% under asking)${l.flagged ? " 🚩 FLAGGED" : ""}`
            : "";
        return `- **${l.title}** — ${l.price} [${l.status}]\n   📍 ${l.location} | 👤 ${l.sellerName}\n   🔗 ${l.url}${kbbLine}`;
      })
      .join("\n\n");

    return {
      content: [{ type: "text" as const, text: summary }],
    };
  };
}

export function createUpdateListingStatusHandler() {
  return async (args: { id: string; status: string }) => {
    const existing = getListing(args.id);
    if (!existing) {
      return {
        content: [{ type: "text" as const, text: `Listing ${args.id} not found.` }],
        isError: true,
      };
    }
    setStatus(args.id, args.status);
    return {
      content: [{ type: "text" as const, text: `Listing ${args.id} status set to "${args.status}".` }],
    };
  };
}
