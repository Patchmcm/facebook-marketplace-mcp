import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";

const STORAGE_DIR = path.join(os.homedir(), ".fb-marketplace");
const DB_FILE = path.join(STORAGE_DIR, "listings.db");

export interface SavedListing {
  id: string;
  title: string;
  price: string;
  mileage: string | null;
  year: number | null;
  trim: string | null;
  color: string | null;
  location: string;
  sellerName: string;
  sellerProfileUrl: string | null;
  url: string;
  description: string | null;
  condition: string | null;
  photos: string[];
  firstSeen: string;
  kbbValue: number | null;
  pctUnderKbb: number | null;
  flagged: 0 | 1;
  status: string;
  outreachDraft: string | null;
}

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
  db = new Database(DB_FILE);
  db.exec(`
    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      price TEXT NOT NULL,
      mileage TEXT,
      year INTEGER,
      trim TEXT,
      color TEXT,
      location TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      seller_profile_url TEXT,
      url TEXT NOT NULL,
      description TEXT,
      condition TEXT,
      photos TEXT NOT NULL DEFAULT '[]',
      first_seen TEXT NOT NULL,
      kbb_value REAL,
      pct_under_kbb REAL,
      flagged INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      outreach_draft TEXT
    );
  `);
  return db;
}

function rowToListing(row: any): SavedListing {
  return {
    id: row.id,
    title: row.title,
    price: row.price,
    mileage: row.mileage,
    year: row.year,
    trim: row.trim,
    color: row.color,
    location: row.location,
    sellerName: row.seller_name,
    sellerProfileUrl: row.seller_profile_url,
    url: row.url,
    description: row.description,
    condition: row.condition,
    photos: JSON.parse(row.photos ?? "[]"),
    firstSeen: row.first_seen,
    kbbValue: row.kbb_value,
    pctUnderKbb: row.pct_under_kbb,
    flagged: row.flagged,
    status: row.status,
    outreachDraft: row.outreach_draft,
  };
}

export function upsertListing(
  listing: Omit<
    SavedListing,
    "firstSeen" | "kbbValue" | "pctUnderKbb" | "flagged" | "status" | "outreachDraft"
  >
): { listing: SavedListing; isNew: boolean } {
  const database = getDb();
  const existing = database
    .prepare("SELECT * FROM listings WHERE id = ?")
    .get(listing.id);

  if (existing) {
    database
      .prepare(
        `UPDATE listings SET title=?, price=?, mileage=?, year=?, trim=?, color=?,
         location=?, seller_name=?, seller_profile_url=?, url=?, description=?,
         condition=?, photos=? WHERE id=?`
      )
      .run(
        listing.title,
        listing.price,
        listing.mileage,
        listing.year,
        listing.trim,
        listing.color,
        listing.location,
        listing.sellerName,
        listing.sellerProfileUrl,
        listing.url,
        listing.description,
        listing.condition,
        JSON.stringify(listing.photos),
        listing.id
      );
    const row = database.prepare("SELECT * FROM listings WHERE id = ?").get(listing.id);
    return { listing: rowToListing(row), isNew: false };
  }

  database
    .prepare(
      `INSERT INTO listings
       (id, title, price, mileage, year, trim, color, location, seller_name,
        seller_profile_url, url, description, condition, photos, first_seen)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      listing.id,
      listing.title,
      listing.price,
      listing.mileage,
      listing.year,
      listing.trim,
      listing.color,
      listing.location,
      listing.sellerName,
      listing.sellerProfileUrl,
      listing.url,
      listing.description,
      listing.condition,
      JSON.stringify(listing.photos),
      new Date().toISOString()
    );

  const row = database.prepare("SELECT * FROM listings WHERE id = ?").get(listing.id);
  return { listing: rowToListing(row), isNew: true };
}

export function setKbbValue(
  id: string,
  kbbValue: number,
  pctUnderKbb: number,
  flagged: boolean
): void {
  getDb()
    .prepare(
      "UPDATE listings SET kbb_value=?, pct_under_kbb=?, flagged=? WHERE id=?"
    )
    .run(kbbValue, pctUnderKbb, flagged ? 1 : 0, id);
}

export function setOutreachDraft(id: string, draft: string): void {
  getDb()
    .prepare("UPDATE listings SET outreach_draft=?, status='draft_ready' WHERE id=?")
    .run(draft, id);
}

export function setStatus(id: string, status: string): void {
  getDb().prepare("UPDATE listings SET status=? WHERE id=?").run(status, id);
}

export function getListing(id: string): SavedListing | undefined {
  const row = getDb().prepare("SELECT * FROM listings WHERE id = ?").get(id);
  return row ? rowToListing(row as any) : undefined;
}

export function listListings(filter?: { flaggedOnly?: boolean; status?: string }): SavedListing[] {
  const database = getDb();
  let rows: any[];
  if (filter?.flaggedOnly) {
    rows = database.prepare("SELECT * FROM listings WHERE flagged = 1 ORDER BY first_seen DESC").all();
  } else if (filter?.status) {
    rows = database
      .prepare("SELECT * FROM listings WHERE status = ? ORDER BY first_seen DESC")
      .all(filter.status);
  } else {
    rows = database.prepare("SELECT * FROM listings ORDER BY first_seen DESC").all();
  }
  return rows.map(rowToListing);
}
