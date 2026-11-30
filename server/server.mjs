import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { extname, resolve, sep } from "node:path";
import { createDatabase } from "./db.mjs";

const port = Number(process.env.PORT || process.env.API_PORT || 3001);
const distDir = resolve("dist");
const db = await createDatabase();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

const send = (res, code, value) => {
  res.writeHead(code, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-allow-methods": "GET, POST, PUT, PATCH, OPTIONS",
  });
  res.end(JSON.stringify(value));
};

const serveStatic = async (res, pathname) => {
  try {
    const cleanPath = decodeURIComponent(pathname).replace(/^\/+/, "");
    const candidate = resolve(distDir, cleanPath || "index.html");
    if (candidate !== distDir && !candidate.startsWith(distDir + sep)) {
      return false;
    }

    let target = candidate;
    let info = await stat(target).catch(() => null);
    if (!info || info.isDirectory()) {
      target = resolve(distDir, "index.html");
      info = await stat(target).catch(() => null);
      if (!info || !info.isFile()) return false;
    }

    const content = await readFile(target);
    const type = mimeTypes[extname(target).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "content-type": type });
    res.end(content);
    return true;
  } catch {
    return false;
  }
};

const body = (req) =>
  new Promise((ok, fail) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        ok(raw ? JSON.parse(raw) : {});
      } catch {
        fail(new Error("Invalid JSON body"));
      }
    });
  });

const bearerToken = (req) => (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

const hash = (password) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
};

const matches = (password, encoded) => {
  const [salt, hex] = encoded.split(":");
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url || "/", "http://localhost");
  const path = url.pathname;

  try {
    if (path === "/api/health") return send(res, 200, { ok: true, database: db.mode });

    if (path === "/api/state" && req.method === "GET") {
      return send(res, 200, await db.getState(bearerToken(req)));
    }

    if (path === "/api/auth" && req.method === "POST") {
      const { email, password, name } = await body(req);
      if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 8) {
        return send(res, 400, {
          error: "Enter a valid email and a password with at least 8 characters.",
        });
      }
      let user = await db.findUserByEmail(email);
      if (user && !matches(password, user.password)) {
        return send(res, 401, { error: "Email or password is incorrect." });
      }
      if (!user) {
        if (!name)
          return send(res, 404, { error: "Account not found. Choose Sign Up to create one." });
        user = await db.createUser({
          id: randomBytes(12).toString("hex"),
          email,
          name,
          password: hash(password),
        });
      }
      const token = randomBytes(32).toString("hex");
      await db.createSession(token, user);
      return send(res, 200, { token, user: { id: user.id, name: user.name, email: user.email } });
    }

    if (path === "/api/auth/logout" && req.method === "POST") {
      await db.deleteSession(bearerToken(req));
      return send(res, 200, { ok: true });
    }

    if (path === "/api/auctions" && req.method === "POST") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in to create an auction." });
      const x = await body(req);
      const start = Number(x.start),
        end = Number(x.end),
        price = Number(x.price),
        increment = Number(x.increment);
      if (
        !x.title?.trim() ||
        !x.description?.trim() ||
        !x.category ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !Number.isFinite(increment) ||
        increment <= 0 ||
        end <= start ||
        end <= Date.now()
      ) {
        return send(res, 400, { error: "Auction details or dates are invalid." });
      }
      const auction = await db.createAuction({
        id: Date.now(),
        title: x.title.trim(),
        description: x.description.trim(),
        category: x.category,
        price,
        bidders: 0,
        image: x.image || "photo-1547996160-81dfa63595aa",
        start,
        end,
        status: start > Date.now() ? "Upcoming" : "Live",
        increment,
        sellerId: user.id,
      });
      return send(res, 201, auction);
    }

    const bidMatch = path.match(/^\/api\/auctions\/(\d+)\/bids$/);
    if (bidMatch && req.method === "POST") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in to place a bid." });
      const amount = Number((await body(req)).amount);
      const result = await db.placeBid({ auctionId: Number(bidMatch[1]), userId: user.id, amount });
      return send(res, 201, result);
    }

    const watchMatch = path.match(/^\/api\/watchlist\/(\d+)$/);
    if (watchMatch && req.method === "PUT") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in to save your watchlist." });
      const watchlist = await db.toggleWatchlist({
        userId: user.id,
        auctionId: Number(watchMatch[1]),
      });
      return send(res, 200, { watchlist });
    }

    if (path === "/api/profile" && req.method === "PATCH") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in first." });
      const { name } = await body(req);
      if (!name?.trim()) return send(res, 400, { error: "Display name is required." });
      const updated = await db.updateProfileName({ userId: user.id, name: name.trim() });
      return send(res, 200, { user: updated });
    }

    if (path === "/api/profile/password" && req.method === "PATCH") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in first." });
      const { currentPassword, newPassword } = await body(req);
      if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
        return send(res, 400, { error: "Enter your current and new passwords." });
      }
      if (newPassword.length < 8) {
        return send(res, 400, { error: "New password must be at least 8 characters." });
      }
      if (newPassword === currentPassword) {
        return send(res, 400, {
          error: "Choose a new password different from your current password.",
        });
      }
      const currentHash = await db.getUserPasswordHash(user.id);
      if (!currentHash || !matches(currentPassword, currentHash)) {
        return send(res, 400, { error: "Current password is incorrect." });
      }
      await db.updatePasswordHash({ userId: user.id, passwordHash: hash(newPassword) });
      return send(res, 200, { ok: true });
    }

    if (path === "/api/admin" && req.method === "GET") {
      const user = await db.getActor(bearerToken(req));
      if (!user) return send(res, 401, { error: "Sign in required." });
      return send(res, 200, await db.getAdminOverview());
    }

    if (!path.startsWith("/api/") && (req.method === "GET" || req.method === "HEAD")) {
      if (await serveStatic(res, path)) return;
    }

    return send(res, 404, { error: "Route not found." });
  } catch (error) {
    return send(res, error.status || 400, { error: error.message || "Request failed." });
  }
});

server.listen(port, "0.0.0.0", () =>
  console.log(`AuctionX listening on http://localhost:${port} (database: ${db.mode})`),
);
