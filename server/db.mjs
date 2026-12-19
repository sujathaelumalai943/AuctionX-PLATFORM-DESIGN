import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createSeedAuctions } from "./catalog.mjs";
import mysql from "mysql2/promise";

export function effectiveStatus(auction, time = Date.now()) {
  if (auction.end <= time) return "Ended";
  if (auction.start != null) return auction.start > time ? "Upcoming" : "Live";
  return auction.status;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function mapAuctionRow(row) {
  return {
    id: Number(row.id),
    title: row.title,
    ...(row.description != null ? { description: row.description } : {}),
    category: row.category,
    price: Number(row.price),
    bidders: Number(row.bidders),
    image: row.image,
    ...(row.start_time != null ? { start: Number(row.start_time) } : {}),
    end: Number(row.end_time),
    status: row.status,
    increment: Number(row.increment_amount),
    ...(row.seller_id != null ? { sellerId: row.seller_id } : {}),
  };
}

function groupBids(rows) {
  const bids = {};
  for (const row of rows) {
    const auctionId = Number(row.auction_id);
    if (!bids[auctionId]) bids[auctionId] = [];
    bids[auctionId].push({
      amount: Number(row.amount),
      time: row.created_at,
      bidder: row.bidder_label,
    });
  }
  return bids;
}

function parseMysqlConfig() {
  if (process.env.MYSQL_URL) {
    const parsed = new URL(process.env.MYSQL_URL);
    return {
      host: parsed.hostname || "127.0.0.1",
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username || "root"),
      password: decodeURIComponent(parsed.password || ""),
      database: parsed.pathname.replace(/^\//, "") || "auctionx",
    };
  }
  return {
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_DATABASE || "auctionx",
  };
}

async function initMysqlStore(dataFile) {
  const cfg = parseMysqlConfig();
  const safeDb = cfg.database.replace(/`/g, "``");

  const bootstrap = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    connectTimeout: 2000,
    multipleStatements: true,
  });

  try {
    const schemaSql = await readFile(resolve("server/schema.sql"), "utf8");
    await bootstrap.query(
      schemaSql
        .replace(/`auctionx`/g, `\`${safeDb}\``)
        .replace(
          /CREATE DATABASE IF NOT EXISTS[^\n]+\n[^\n]+\n[^\n]+\n\nUSE `[^`]+`;/i,
          `CREATE DATABASE IF NOT EXISTS \`${safeDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\nUSE \`${safeDb}\`;`,
        ),
    );
  } finally {
    await bootstrap.end();
  }

  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true,
  });

  // Seed MySQL from existing data/auctionx.json (or default seed) when auctions table is empty.
  const [countRows] = await pool.query("SELECT COUNT(*) AS count FROM auctions");
  if (Number(countRows[0]?.count || 0) === 0) {
    let initial;
    try {
      initial = JSON.parse(await readFile(dataFile, "utf8"));
    } catch {
      initial = {
        auctions: createSeedAuctions(),
        bids: {},
        users: [],
        sessions: {},
        watchlists: {},
      };
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const validUserIds = new Set();
      for (const u of initial.users || []) {
        validUserIds.add(u.id);
        await conn.execute(
          "INSERT IGNORE INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)",
          [u.id, u.email, u.name, u.password],
        );
      }
      for (const [token, s] of Object.entries(initial.sessions || {})) {
        if (validUserIds.has(s.id)) {
          await conn.execute("INSERT IGNORE INTO sessions (token, user_id) VALUES (?, ?)", [
            token,
            s.id,
          ]);
        }
      }
      const validAuctionIds = new Set();
      for (const a of initial.auctions || []) {
        validAuctionIds.add(Number(a.id));
        const sellerId = a.sellerId && validUserIds.has(a.sellerId) ? a.sellerId : null;
        await conn.execute(
          `INSERT IGNORE INTO auctions
            (id, title, description, category, price, bidders, image, start_time, end_time, status, increment_amount, seller_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            Number(a.id),
            a.title,
            a.description ?? null,
            a.category,
            Number(a.price),
            Number(a.bidders || 0),
            a.image,
            a.start != null ? Number(a.start) : null,
            Number(a.end),
            a.status || "Live",
            Number(a.increment || 50),
            sellerId,
          ],
        );
      }
      for (const [auctionIdStr, list] of Object.entries(initial.bids || {})) {
        const auctionId = Number(auctionIdStr);
        if (!validAuctionIds.has(auctionId)) continue;
        // Insert oldest first so AUTO_INCREMENT id DESC preserves newest-first order.
        for (const b of [...list].reverse()) {
          await conn.execute(
            "INSERT INTO bids (auction_id, user_id, amount, bidder_label, created_at) VALUES (?, NULL, ?, ?, ?)",
            [auctionId, Number(b.amount), b.bidder, b.time],
          );
        }
      }
      for (const [userId, ids] of Object.entries(initial.watchlists || {})) {
        if (!validUserIds.has(userId)) continue;
        for (const auctionId of ids) {
          if (validAuctionIds.has(Number(auctionId))) {
            await conn.execute(
              "INSERT IGNORE INTO watchlists (user_id, auction_id) VALUES (?, ?)",
              [userId, Number(auctionId)],
            );
          }
        }
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const seedAuctions = createSeedAuctions();
  const maxSeedId = Math.max(0, ...seedAuctions.map((auction) => auction.id));
  const [existingSeedRows] = await pool.query("SELECT id FROM auctions WHERE id BETWEEN 1 AND ?", [
    maxSeedId,
  ]);
  const existingSeedIds = new Set(existingSeedRows.map((row) => Number(row.id)));
  const missingSeedAuctions = seedAuctions.filter((auction) => !existingSeedIds.has(auction.id));
  if (missingSeedAuctions.length) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const auction of missingSeedAuctions) {
        await conn.execute(
          `INSERT IGNORE INTO auctions
            (id, title, description, category, price, bidders, image, start_time, end_time, status, increment_amount, seller_id)
           VALUES (?, ?, NULL, ?, ?, ?, ?, NULL, ?, ?, ?, NULL)`,
          [
            auction.id,
            auction.title,
            auction.category,
            auction.price,
            auction.bidders,
            auction.image,
            auction.end,
            auction.status,
            auction.increment,
          ],
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  return {
    mode: "mysql",

    async getActor(token) {
      if (!token) return null;
      const [rows] = await pool.execute(
        `SELECT u.id, u.name, u.email
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?
         LIMIT 1`,
        [token],
      );
      return rows[0] || null;
    },

    async getState(token) {
      const user = await this.getActor(token);
      const [auctionRows] = await pool.query("SELECT * FROM auctions ORDER BY id ASC");
      const [bidRows] = await pool.query(
        "SELECT auction_id, amount, bidder_label, created_at FROM bids ORDER BY id DESC",
      );
      let watchlist = [];
      if (user) {
        const [watchRows] = await pool.execute(
          "SELECT auction_id FROM watchlists WHERE user_id = ?",
          [user.id],
        );
        watchlist = watchRows.map((r) => Number(r.auction_id));
      }
      return {
        auctions: auctionRows.map(mapAuctionRow).map((a) => ({ ...a, status: effectiveStatus(a) })),
        bids: groupBids(bidRows),
        watchlist,
        user: user ? { id: user.id, name: user.name, email: user.email } : null,
      };
    },

    async findUserByEmail(email) {
      const [rows] = await pool.execute(
        "SELECT id, email, name, password_hash AS password FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1",
        [email],
      );
      return rows[0] || null;
    },

    async createUser({ id, email, name, password }) {
      await pool.execute("INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)", [
        id,
        email,
        name,
        password,
      ]);
      return { id, email, name, password };
    },

    async createSession(token, user) {
      await pool.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", [token, user.id]);
    },

    async deleteSession(token) {
      if (!token) return;
      await pool.execute("DELETE FROM sessions WHERE token = ?", [token]);
    },

    async createAuction(auction) {
      await pool.execute(
        `INSERT INTO auctions
          (id, title, description, category, price, bidders, image, start_time, end_time, status, increment_amount, seller_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auction.id,
          auction.title,
          auction.description ?? null,
          auction.category,
          auction.price,
          auction.bidders,
          auction.image,
          auction.start ?? null,
          auction.end,
          auction.status,
          auction.increment,
          auction.sellerId ?? null,
        ],
      );
      return auction;
    },

    async placeBid({ auctionId, userId, amount }) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [auctionRows] = await conn.execute("SELECT * FROM auctions WHERE id = ? FOR UPDATE", [
          auctionId,
        ]);
        if (!auctionRows[0]) throw new HttpError(404, "Auction not found.");

        const auction = mapAuctionRow(auctionRows[0]);
        const [topBidRows] = await conn.execute(
          "SELECT amount FROM bids WHERE auction_id = ? ORDER BY id DESC LIMIT 1",
          [auctionId],
        );
        const highest = topBidRows[0] ? Number(topBidRows[0].amount) : auction.price;
        const status = effectiveStatus(auction);
        if (status !== "Live") {
          throw new HttpError(
            409,
            status === "Upcoming" ? "This auction has not started yet." : "This auction has ended.",
          );
        }

        const minBid = highest + (auction.increment || 50);
        if (!Number.isFinite(amount) || amount < minBid) {
          throw new HttpError(409, `Enter at least $${minBid}.`);
        }

        const bid = {
          amount,
          time: new Date().toISOString(),
          bidder: `Bidder #${userId.slice(0, 4)} (You)`,
        };
        await conn.execute(
          "INSERT INTO bids (auction_id, user_id, amount, bidder_label, created_at) VALUES (?, ?, ?, ?, ?)",
          [auctionId, userId, bid.amount, bid.bidder, bid.time],
        );

        const extended = auction.end - Date.now() <= 30000;
        if (extended) auction.end += 30000;
        auction.status = "Live";

        await conn.execute("UPDATE auctions SET status = ?, end_time = ? WHERE id = ?", [
          auction.status,
          auction.end,
          auction.id,
        ]);

        await conn.commit();
        return { bid, extended, auction };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async toggleWatchlist({ userId, auctionId }) {
      const [auctionRows] = await pool.execute("SELECT id FROM auctions WHERE id = ? LIMIT 1", [
        auctionId,
      ]);
      if (!auctionRows[0]) throw new HttpError(404, "Auction not found.");

      const [existing] = await pool.execute(
        "SELECT 1 FROM watchlists WHERE user_id = ? AND auction_id = ? LIMIT 1",
        [userId, auctionId],
      );
      if (existing.length > 0) {
        await pool.execute("DELETE FROM watchlists WHERE user_id = ? AND auction_id = ?", [
          userId,
          auctionId,
        ]);
      } else {
        await pool.execute("INSERT INTO watchlists (user_id, auction_id) VALUES (?, ?)", [
          userId,
          auctionId,
        ]);
      }

      const [watchRows] = await pool.execute(
        "SELECT auction_id FROM watchlists WHERE user_id = ?",
        [userId],
      );
      return watchRows.map((r) => Number(r.auction_id));
    },

    async updateProfileName({ userId, name }) {
      await pool.execute("UPDATE users SET name = ? WHERE id = ?", [name, userId]);
      const [rows] = await pool.execute("SELECT id, name, email FROM users WHERE id = ? LIMIT 1", [
        userId,
      ]);
      return rows[0];
    },

    async getUserPasswordHash(userId) {
      const [rows] = await pool.execute("SELECT password_hash FROM users WHERE id = ? LIMIT 1", [
        userId,
      ]);
      return rows[0]?.password_hash || null;
    },

    async updatePasswordHash({ userId, passwordHash }) {
      await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, userId]);
    },

    async getAdminOverview() {
      const [userCountRows] = await pool.query("SELECT COUNT(*) AS count FROM users");
      const [auctionRows] = await pool.query("SELECT * FROM auctions ORDER BY id ASC");
      const [bidRows] = await pool.query(
        "SELECT auction_id, amount, bidder_label, created_at FROM bids ORDER BY id DESC",
      );
      return {
        userCount: Number(userCountRows[0]?.count || 0),
        auctions: auctionRows.map(mapAuctionRow),
        bids: groupBids(bidRows),
      };
    },

    async close() {
      await pool.end();
    },
  };
}

async function initJsonStore(dataFile) {
  let db;
  try {
    db = JSON.parse(await readFile(dataFile, "utf8"));
  } catch {
    db = { auctions: createSeedAuctions(), bids: {}, users: [], sessions: {}, watchlists: {} };
  }

  const persist = async () => {
    await mkdir(dirname(dataFile), { recursive: true });
    await writeFile(dataFile, JSON.stringify(db, null, 2));
  };
  const existingIds = new Set(db.auctions.map((auction) => Number(auction.id)));
  const missing = createSeedAuctions().filter((auction) => !existingIds.has(auction.id));
  if (missing.length) {
    db.auctions.push(...missing);
    await persist();
  }

  return {
    mode: "json",

    async getActor(token) {
      return token ? db.sessions[token] || null : null;
    },

    async getState(token) {
      const user = await this.getActor(token);
      const auctions = db.auctions.map((a) => ({ ...a, status: effectiveStatus(a) }));
      return {
        auctions,
        bids: db.bids,
        watchlist: user ? db.watchlists[user.id] || [] : [],
        user: user ? { id: user.id, name: user.name, email: user.email } : null,
      };
    },

    async findUserByEmail(email) {
      return db.users.find((x) => x.email.toLowerCase() === email.toLowerCase()) || null;
    },

    async createUser({ id, email, name, password }) {
      const user = { id, email, name, password };
      db.users.push(user);
      await persist();
      return user;
    },

    async createSession(token, user) {
      db.sessions[token] = { id: user.id, name: user.name, email: user.email };
      await persist();
    },

    async deleteSession(token) {
      if (!token) return;
      delete db.sessions[token];
      await persist();
    },

    async createAuction(auction) {
      db.auctions.push(auction);
      await persist();
      return auction;
    },

    async placeBid({ auctionId, userId, amount }) {
      const auction = db.auctions.find((a) => a.id === auctionId);
      if (!auction) throw new HttpError(404, "Auction not found.");
      const bids = db.bids[auction.id] || [];
      const highest = bids[0]?.amount ?? auction.price;
      const status = effectiveStatus(auction);
      if (status !== "Live") {
        throw new HttpError(
          409,
          status === "Upcoming" ? "This auction has not started yet." : "This auction has ended.",
        );
      }
      auction.status = "Live";
      if (!Number.isFinite(amount) || amount < highest + (auction.increment || 50)) {
        throw new HttpError(409, `Enter at least $${highest + (auction.increment || 50)}.`);
      }
      const bid = {
        amount,
        time: new Date().toISOString(),
        bidder: `Bidder #${userId.slice(0, 4)} (You)`,
      };
      db.bids[auction.id] = [bid, ...bids];
      const extended = auction.end - Date.now() <= 30000;
      if (extended) auction.end += 30000;
      await persist();
      return { bid, extended, auction };
    },

    async toggleWatchlist({ userId, auctionId }) {
      if (!db.auctions.some((a) => a.id === auctionId))
        throw new HttpError(404, "Auction not found.");
      const list = new Set(db.watchlists[userId] || []);
      if (list.has(auctionId)) list.delete(auctionId);
      else list.add(auctionId);
      db.watchlists[userId] = [...list];
      await persist();
      return db.watchlists[userId];
    },

    async updateProfileName({ userId, name }) {
      const stored = db.users.find((x) => x.id === userId);
      if (!stored) throw new HttpError(404, "User not found.");
      stored.name = name;
      for (const s of Object.values(db.sessions)) if (s.id === userId) s.name = name;
      await persist();
      return { id: stored.id, name: stored.name, email: stored.email };
    },

    async getUserPasswordHash(userId) {
      return db.users.find((x) => x.id === userId)?.password || null;
    },

    async updatePasswordHash({ userId, passwordHash }) {
      const stored = db.users.find((x) => x.id === userId);
      if (!stored) throw new HttpError(404, "User not found.");
      stored.password = passwordHash;
      await persist();
    },

    async getAdminOverview() {
      return { userCount: db.users.length, auctions: db.auctions, bids: db.bids };
    },

    async close() {},
  };
}

export async function createDatabase() {
  const dataFile = resolve(process.env.AUCTIONX_DATA_FILE || "data/auctionx.json");
  const useMysql = process.env.USE_MYSQL !== "false";
  const mysqlRequired = process.env.MYSQL_REQUIRED === "true";

  if (useMysql) {
    try {
      return await initMysqlStore(dataFile);
    } catch (error) {
      if (mysqlRequired) throw error;
      console.warn(
        `MySQL unavailable (${error.code || error.message}). Using local JSON store at ${dataFile}.`,
      );
    }
  }

  return initJsonStore(dataFile);
}
