import { createSeedAuctions } from "../server/catalog.mjs";

const tokenKey = "ax-token";
const localDbKey = "ax-local-db";
const apiRoot = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
let localFallbackActive = false;

export function isUsingLocalFallback() {
  return localFallbackActive;
}

type StoredAuction = {
  id: number;
  title: string;
  category: string;
  price: number;
  bidders: number;
  image: string;
  end: number;
  start?: number;
  status: string;
  description?: string;
  increment?: number;
  sellerId?: string;
};

type StoredBid = { amount: number; time: string; bidder: string };
type StoredUser = { id: string; email: string; name: string; password: string };
type LocalDb = {
  auctions: StoredAuction[];
  bids: Record<number, StoredBid[]>;
  users: StoredUser[];
  sessions: Record<string, { id: string; name: string; email: string }>;
  watchlists: Record<string, number[]>;
};

function createSeedDb(): LocalDb {
  return { auctions: createSeedAuctions(), bids: {}, users: [], sessions: {}, watchlists: {} };
}

function readLocalDb(): LocalDb {
  try {
    const raw = localStorage.getItem(localDbKey);
    if (raw) {
      const db = JSON.parse(raw) as LocalDb;
      const existingIds = new Set(db.auctions.map((auction) => auction.id));
      const missing = createSeedAuctions().filter((auction) => !existingIds.has(auction.id));
      if (missing.length) {
        db.auctions.push(...missing);
        writeLocalDb(db);
      }
      return db;
    }
  } catch {
    // Ignore corrupt local store and re-seed below.
  }
  const fresh = createSeedDb();
  writeLocalDb(fresh);
  return fresh;
}

function writeLocalDb(db: LocalDb) {
  try {
    localStorage.setItem(localDbKey, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function effectiveStatus(auction: StoredAuction, time = Date.now()) {
  if (auction.end <= time) return "Ended";
  if (auction.start != null) return auction.start > time ? "Upcoming" : "Live";
  return auction.status;
}

function randomHex(bytes: number) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Fallback local engine used automatically when the frontend is deployed
 * on static-only hosting where no Node.js `/api` server is running.
 */
function localApi<T>(path: string, init: RequestInit = {}): T {
  const method = (init.method || "GET").toUpperCase();
  const db = readLocalDb();
  const token = localStorage.getItem(tokenKey) || "";
  const actor = db.sessions[token] || null;
  const payload = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};

  if (path === "/state" && method === "GET") {
    return {
      auctions: db.auctions.map((a) => ({ ...a, status: effectiveStatus(a) })),
      bids: db.bids,
      watchlist: actor ? db.watchlists[actor.id] || [] : [],
      user: actor ? { id: actor.id, name: actor.name, email: actor.email } : null,
    } as T;
  }

  if (path === "/auth" && method === "POST") {
    const email = String(payload.email || "");
    const password = String(payload.password || "");
    const name = payload.name ? String(payload.name) : "";
    if (!email || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
      throw new Error("Enter a valid email and a password with at least 8 characters.");
    }
    let user = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (user && user.password !== password) {
      throw new Error("Email or password is incorrect.");
    }
    if (!user) {
      if (!name.trim()) throw new Error("Account not found. Choose Sign Up to create one.");
      user = { id: randomHex(12), email, name: name.trim(), password };
      db.users.push(user);
    }
    const nextToken = randomHex(16);
    db.sessions[nextToken] = { id: user.id, name: user.name, email: user.email };
    writeLocalDb(db);
    return { token: nextToken, user: { id: user.id, name: user.name, email: user.email } } as T;
  }

  if (path === "/auth/logout" && method === "POST") {
    if (token) {
      delete db.sessions[token];
      writeLocalDb(db);
    }
    return { ok: true } as T;
  }

  if (path === "/auctions" && method === "POST") {
    if (!actor) throw new Error("Sign in to create an auction.");
    const start = Number(payload.start);
    const end = Number(payload.end);
    const price = Number(payload.price);
    const increment = Number(payload.increment);
    const title = String(payload.title || "").trim();
    const description = String(payload.description || "").trim();
    const category = String(payload.category || "");
    if (
      !title ||
      !description ||
      !category ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(increment) ||
      increment <= 0 ||
      end <= start ||
      end <= Date.now()
    ) {
      throw new Error("Auction details or dates are invalid.");
    }
    const auction: StoredAuction = {
      id: Date.now(),
      title,
      description,
      category,
      price,
      bidders: 0,
      image: String(payload.image || "photo-1547996160-81dfa63595aa"),
      start,
      end,
      status: start > Date.now() ? "Upcoming" : "Live",
      increment,
      sellerId: actor.id,
    };
    db.auctions.push(auction);
    writeLocalDb(db);
    return auction as T;
  }

  const bidMatch = path.match(/^\/auctions\/(\d+)\/bids$/);
  if (bidMatch && method === "POST") {
    if (!actor) throw new Error("Sign in to place a bid.");
    const auction = db.auctions.find((a) => a.id === Number(bidMatch[1]));
    if (!auction) throw new Error("Auction not found.");
    const amount = Number(payload.amount);
    const auctionBids = db.bids[auction.id] || [];
    const highest = auctionBids[0]?.amount ?? auction.price;
    const status = effectiveStatus(auction);
    if (status !== "Live") {
      throw new Error(
        status === "Upcoming" ? "This auction has not started yet." : "This auction has ended.",
      );
    }
    auction.status = "Live";
    if (!Number.isFinite(amount) || amount < highest + (auction.increment || 50)) {
      throw new Error(
        `Enter at least $${(highest + (auction.increment || 50)).toLocaleString("en-US")}.`,
      );
    }
    const bid: StoredBid = {
      amount,
      time: new Date().toISOString(),
      bidder: `Bidder #${actor.id.slice(0, 4)} (You)`,
    };
    db.bids[auction.id] = [bid, ...auctionBids];
    const extended = auction.end - Date.now() <= 30000;
    if (extended) auction.end += 30000;
    writeLocalDb(db);
    return { bid, extended, auction } as T;
  }

  const watchMatch = path.match(/^\/watchlist\/(\d+)$/);
  if (watchMatch && method === "PUT") {
    if (!actor) throw new Error("Sign in to save your watchlist.");
    const id = Number(watchMatch[1]);
    if (!db.auctions.some((a) => a.id === id)) throw new Error("Auction not found.");
    const set = new Set(db.watchlists[actor.id] || []);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    db.watchlists[actor.id] = [...set];
    writeLocalDb(db);
    return { watchlist: db.watchlists[actor.id] } as T;
  }

  if (path === "/profile/password" && method === "PATCH") {
    if (!actor) throw new Error("Sign in first.");
    const currentPassword = String(payload.currentPassword || "");
    const newPassword = String(payload.newPassword || "");
    const stored = db.users.find((x) => x.id === actor.id);
    if (!stored || stored.password !== currentPassword) {
      throw new Error("Current password is incorrect.");
    }
    if (newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters.");
    }
    if (newPassword === currentPassword) {
      throw new Error("Choose a new password different from your current password.");
    }
    stored.password = newPassword;
    writeLocalDb(db);
    return { ok: true } as T;
  }

  if (path === "/profile" && method === "PATCH") {
    if (!actor) throw new Error("Sign in first.");
    const name = String(payload.name || "").trim();
    if (!name) throw new Error("Display name is required.");
    const stored = db.users.find((x) => x.id === actor.id);
    if (stored) stored.name = name;
    for (const s of Object.values(db.sessions)) if (s.id === actor.id) s.name = name;
    writeLocalDb(db);
    return { user: { id: actor.id, name, email: actor.email } } as T;
  }

  if (path === "/admin" && method === "GET") {
    if (!actor) throw new Error("Sign in required.");
    return { userCount: db.users.length, auctions: db.auctions, bids: db.bids } as T;
  }

  throw new Error("Route not found.");
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  const token = localStorage.getItem(tokenKey);
  if (token) headers.set("authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${apiRoot}${path}`, { ...init, headers });
  } catch {
    localFallbackActive = true;
    return localApi<T>(path, init);
  }

  const contentType = response.headers.get("content-type") || "";
  const raw = await response.text();
  let result: { error?: string } | null = null;
  if (contentType.includes("application/json") || raw.trim().startsWith("{")) {
    try {
      result = raw ? (JSON.parse(raw) as { error?: string }) : {};
    } catch {
      result = null;
    }
  }

  if (!result) {
    // Non-JSON response (e.g. HTML 404 or SPA fallback from static hosting): fall back locally.
    localFallbackActive = true;
    return localApi<T>(path, init);
  }

  localFallbackActive = false;
  if (!response.ok) throw new Error(result.error || "The request failed.");
  return result as T;
}

export { tokenKey };
