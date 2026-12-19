import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, isUsingLocalFallback, tokenKey } from "./api";
import { createSeedAuctions } from "../server/catalog.mjs";

type Product = {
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
type Bid = { amount: number; time: string; bidder: string };
type DemoNotification = {
  id: string;
  auctionId: number;
  title: string;
  message: string;
  time: string;
  read: boolean;
};
type DemoOrderStatus = "Awaiting seller shipment" | "Shipped" | "Delivered";
type DemoOrder = {
  id: string;
  auctionId: number;
  buyerId: string;
  sellerId?: string;
  amount: number;
  placedAt: string;
  trackingNumber: string;
  carrier?: string;
  status: DemoOrderStatus;
  shippedAt?: string;
  deliveredAt?: string;
  shipping: {
    recipient: string;
    email: string;
    address: string;
    city: string;
    postalCode: string;
  };
};
const demoOrderStages: DemoOrderStatus[] = ["Awaiting seller shipment", "Shipped", "Delivered"];
const initialTime = Date.now();
const products: Product[] = [
  {
    id: 1,
    title: "Rolex Submariner Date",
    category: "Watches",
    price: 8450,
    bidders: 24,
    image: "photo-1547996160-81dfa63595aa",
    end: initialTime + 8235000,
    status: "Live",
  },
  {
    id: 2,
    title: "Leica Q2 Digital Camera",
    category: "Electronics",
    price: 2850,
    bidders: 18,
    image: "photo-1516035069371-29a1b244cc32",
    end: initialTime + 14542000,
    status: "Live",
  },
  {
    id: 3,
    title: "Air Jordan 1 Retro High OG",
    category: "Fashion",
    price: 420,
    bidders: 32,
    image: "photo-1600185365483-26d7a4cc7519",
    end: initialTime + 3720000,
    status: "Live",
  },
  {
    id: 4,
    title: "Mid-Century Lounge Chair",
    category: "Home & Living",
    price: 1250,
    bidders: 12,
    image: "photo-1567538096630-e0c55bd6374c",
    end: initialTime + 23250000,
    status: "Live",
  },
  {
    id: 5,
    title: "Abstract Canvas No. 08",
    category: "Art & Collectibles",
    price: 680,
    bidders: 9,
    image: "photo-1541961017774-22349e4a1262",
    end: initialTime + 86400000,
    status: "Upcoming",
  },
  {
    id: 6,
    title: "Marshall Stanmore Speaker",
    category: "Electronics",
    price: 240,
    bidders: 16,
    image: "photo-1608043152269-423dbba4e7e1",
    end: initialTime - 1000,
    status: "Ended",
  },
];
const categories = [
  "All Categories",
  "Watches",
  "Electronics",
  "Fashion",
  "Art & Collectibles",
  "Home & Living",
  "Vehicles",
  "Jewelry",
  "Sports & Outdoors",
  "Books & Comics",
  "Musical Instruments",
  "Gaming & Toys",
  "Coins & Stamps",
];
const categoryIcons: Record<string, string> = {
  Watches: "watch",
  Electronics: "monitor",
  Fashion: "bag",
  "Art & Collectibles": "art",
  "Home & Living": "home",
  Vehicles: "car",
  Jewelry: "gem",
  "Sports & Outdoors": "trophy",
  "Books & Comics": "book",
  "Musical Instruments": "music",
  "Gaming & Toys": "gamepad",
  "Coins & Stamps": "coin",
};
const money = (n: number) => "$" + n.toLocaleString("en-US");
const heroWatchImage = `${import.meta.env.BASE_URL}images/hero-watch.jpg`;
function saved<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function Icon({ name, className = "" }: { name: string; className?: string }) {
  const paths: Record<string, string> = {
    arrow: "M5 12h14m-6-6 6 6-6 6",
    search: "m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
    heart:
      "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-9.6a5.5 5.5 0 0 0 0-7.8Z",
    clock: "M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
    users:
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M13 3a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    shield: "m12 3 9 4v5c0 5-9 10-9 10S3 17 3 12V7l9-4Zm-4 9 3 3 5-6",
    bolt: "m13 2-9 12h7l-1 8 10-13h-7l0-7Z",
    check: "m5 12 4 4L19 6",
    watch: "M8 6V2h8v4M8 18v4h8v-4M12 8v4l2 2M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
    monitor: "M3 3h18v13H3zM8 21h8m-4-5v5",
    bag: "M5 7h14l2 15H3L5 7Zm3 0V5a4 4 0 0 1 8 0v2",
    art: "M3 3h18v18H3zM7 16l4-5 3 3 3-4 4 6M7 7h.01",
    home: "m3 10 9-8 9 8v12h-7v-7h-4v7H3V10",
    car: "m5 6-3 9v5h3v-3h14v3h3v-5l-3-9H5Zm-2 6h18M6 15h.01M18 15h.01",
    gem: "M6 3h12l4 6-10 12L2 9l4-6Zm-4 6h20M11 3l-2 6 3 12 3-12-2-6",
    book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
    music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    gamepad:
      "M6 12h4m-2-2v4m7-2h.01M18 10h.01M6.5 6h11a4.5 4.5 0 0 1 4.4 5.5l-.8 3.6a3 3 0 0 1-5.2 1.3L14 14h-4l-1.9 2.4a3 3 0 0 1-5.2-1.3l-.8-3.6A4.5 4.5 0 0 1 6.5 6Z",
    coin: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm3 7.5a3 3 0 1 0 0 5M9 11h5m-5 2h5",
    gavel: "m14 3 7 7-4 4-7-7 4-4ZM3 20l10-10M2 22h10",
    menu: "M3 6h18M3 12h18M3 18h18",
    chart: "M3 3v18h18M18 17V9M13 17V5M8 17v-3",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0",
    trophy: "M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4",
    user: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  };
  return (
    <svg
      className={`w-5 h-5 shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.gavel} />
    </svg>
  );
}
function Photo({ product, className = "" }: { product: Product; className?: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className={`flex items-center justify-center bg-slate-100 ${className}`}>
      <svg viewBox="0 0 120 90" role="img" aria-label={product.title} className="h-32 w-40">
        <rect x="30" y="15" width="60" height="60" rx="12" fill="#e2e8f0" />
        <path d="m45 56 12-16 8 10 8-6 10 14" fill="none" stroke="#64748b" strokeWidth="3" />
        <circle cx="47" cy="32" r="5" fill="#64748b" />
      </svg>
    </div>
  ) : (
    <img
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      src={
        product.image.startsWith("/") || product.image.startsWith("data:")
          ? product.image
          : `https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=800&q=85`
      }
      alt={product.title}
    />
  );
}
function remaining(end: number, now: number) {
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s`;
}
function auctionStatus(product: Product, now: number) {
  if (product.end <= now) return "Ended";
  if (product.start !== undefined) return product.start > now ? "Upcoming" : "Live";
  return product.status;
}
const primary =
  "min-h-11 rounded-lg bg-gradient-to-r from-violet-600 to-blue-500 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-violet-500/15 transition-colors hover:from-violet-700 hover:to-blue-600 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2";
const secondary =
  "min-h-11 rounded-lg border border-violet-200 bg-white px-5 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-500";
const field =
  "min-h-12 w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500";
function App() {
  const [page, setPage] = useState("Authentication");
  const [items, setItems] = useState<Product[]>(() =>
    saved("ax-products", createSeedAuctions(initialTime)),
  );
  const categoryNames = [
    "All Categories",
    ...Array.from(
      new Set([...categories.slice(1), ...items.map((item) => item.category).filter(Boolean)]),
    ),
  ];
  const [watchlist, setWatchlist] = useState<number[]>(() => saved("ax-watch", []));
  const [bids, setBids] = useState<Record<number, Bid[]>>(() => saved("ax-bids", {}));
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [status, setStatus] = useState("Live");
  const [sort, setSort] = useState("Ending soon");
  const [maxPrice, setMaxPrice] = useState("");
  const [toast, setToast] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [error, setError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [auth, setAuth] = useState("Login");
  const [user, setUser] = useState("");
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [orders, setOrders] = useState<DemoOrder[]>(() => saved("ax-demo-orders", []));
  const [notifications, setNotifications] = useState<DemoNotification[]>([]);
  const seenNotificationIds = useRef(new Set<string>());
  const demoBids = useRef<Record<number, Bid[]>>({});
  const withDemoBids = (serverBids: Record<number, Bid[]>) => {
    const merged = { ...serverBids };
    for (const [auctionId, bids] of Object.entries(demoBids.current)) {
      const id = Number(auctionId);
      merged[id] = [...bids, ...(serverBids[id] || [])].sort(
        (a, b) => Date.parse(b.time) - Date.parse(a.time),
      );
    }
    return merged;
  };
  const [dashTab, setDashTab] = useState("My Active Bids");
  const [menu, setMenu] = useState(false);
  const [gallery, setGallery] = useState(0);
  const [adminTab, setAdminTab] = useState("Auction management");
  const navigation = [
    ["Dashboard", "home"],
    ["Explore Auctions", "search"],
    ["Categories", "bag"],
    ["About Us", "shield"],
    ["Sell an Item", "gavel"],
    ["Admin Dashboard", "chart"],
    ["Notifications", "bell"],
    ["Profile Settings", "user"],
  ];
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    api<{
      auctions: Product[];
      bids: Record<number, Bid[]>;
      watchlist: number[];
      user: { id: string; name: string; email: string } | null;
    }>("/state")
      .then((data) => {
        setItems(data.auctions);
        setBids(withDemoBids(data.bids));
        setWatchlist(data.watchlist);
        if (data.user) {
          setUser(data.user.name);
          setUserId(data.user.id);
          setUserEmail(data.user.email);
        }
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      seenNotificationIds.current.clear();
      return;
    }
    const stored = saved<DemoNotification[]>(`ax-notifications-${userId}`, []);
    setNotifications(stored);
    seenNotificationIds.current = new Set(stored.map((notification) => notification.id));
  }, [userId]);
  useEffect(() => {
    if (userId) {
      localStorage.setItem(`ax-notifications-${userId}`, JSON.stringify(notifications));
    }
  }, [notifications, userId]);
  useEffect(() => {
    if (userId) {
      localStorage.setItem("ax-demo-orders", JSON.stringify(orders));
    }
  }, [orders, userId]);
  useEffect(() => {
    const syncOrders = (event: StorageEvent) => {
      if (event.key === "ax-demo-orders") {
        setOrders(saved<DemoOrder[]>("ax-demo-orders", []));
      }
    };
    window.addEventListener("storage", syncOrders);
    return () => window.removeEventListener("storage", syncOrders);
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if (!userId || isUsingLocalFallback()) return;
    let active = true;
    const pollForOutbids = async () => {
      if (isUsingLocalFallback()) return;
      try {
        const state = await api<{
          auctions: Product[];
          bids: Record<number, Bid[]>;
        }>("/state");
        if (!active) return;
        setItems(state.auctions);
        setBids(withDemoBids(state.bids));
        const ownBidder = `Bidder #${userId.slice(0, 4)} (You)`;
        for (const auction of state.auctions) {
          const auctionBids = state.bids[auction.id] || [];
          const ownHighest = Math.max(
            0,
            ...auctionBids.filter((bid) => bid.bidder === ownBidder).map((bid) => bid.amount),
          );
          const leader = auctionBids[0];
          if (
            !ownHighest ||
            !leader ||
            leader.bidder === ownBidder ||
            leader.amount <= ownHighest
          ) {
            continue;
          }
          const id = `outbid-${auction.id}-${leader.time}-${leader.amount}`;
          if (seenNotificationIds.current.has(id)) continue;
          seenNotificationIds.current.add(id);
          const notification: DemoNotification = {
            id,
            auctionId: auction.id,
            title: "You’ve been outbid",
            message: `${leader.bidder} placed ${money(leader.amount)} on ${auction.title}.`,
            time: leader.time,
            read: false,
          };
          setNotifications((current) => [notification, ...current].slice(0, 50));
          setToast(notification.message);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not check for new bids.");
      }
    };
    void pollForOutbids();
    const timer = setInterval(pollForOutbids, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [userId]);
  const navigate = (to: string) => {
    setPage(to);
    setMenu(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Could not end the server session.");
    }
    demoBids.current = {};
    localStorage.removeItem(tokenKey);
    setUser("");
    setUserId("");
    setUserEmail("");
    setWatchlist([]);
    setAuth("Login");
    navigate("Authentication");
  };
  const open = (id: number) => {
    setSelected(id);
    setBidAmount("");
    setGallery(0);
    navigate("Details");
  };
  const toggleWatch = async (id: number) => {
    try {
      const r = await api<{ watchlist: number[] }>(`/watchlist/${id}`, { method: "PUT" });
      setWatchlist(r.watchlist);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Sign in to save your watchlist.");
    }
  };
  const startDemoCheckout = (auctionId: number) => {
    setSelected(auctionId);
    navigate("Demo Checkout");
  };
  const openOrders = () => {
    setDashTab("Orders & Tracking");
    navigate("Dashboard");
  };
  const addDemoShipment = (orderId: string, carrier: string, trackingNumber: string) => {
    const order = orders.find(
      (item) =>
        item.id === orderId &&
        item.sellerId === userId &&
        item.status === "Awaiting seller shipment",
    );
    if (!order) {
      setError("This order is not awaiting shipment for your seller account.");
      return;
    }
    setOrders((current) =>
      current.map((item) =>
        item.id === orderId
          ? {
              ...item,
              carrier,
              trackingNumber,
              status: "Shipped",
              shippedAt: new Date().toISOString(),
            }
          : item,
      ),
    );
    setError("");
    setToast("Shipping details added. The buyer can now track the demo shipment.");
  };
  const markDemoDelivered = (orderId: string) => {
    const order = orders.find(
      (item) => item.id === orderId && item.sellerId === userId && item.status === "Shipped",
    );
    if (!order) {
      setError("This shipment cannot be marked delivered from this seller account.");
      return;
    }
    setOrders((current) =>
      current.map((item) =>
        item.id === orderId
          ? { ...item, status: "Delivered", deliveredAt: new Date().toISOString() }
          : item,
      ),
    );
    setError("");
    setToast("Demo order marked delivered.");
  };
  const product = items.find((p) => p.id === selected) || items[0];
  const current = (p: Product) => bids[p.id]?.[0]?.amount ?? p.price;
  const ownBidder = userId ? `Bidder #${userId.slice(0, 4)} (You)` : "";
  const live = items.filter((p) => auctionStatus(p, now) === "Live");
  const isWonByUser =
    !!userId &&
    auctionStatus(product, now) === "Ended" &&
    bids[product.id]?.[0]?.bidder === ownBidder;
  const wonAuctions = items.filter(
    (p) => userId && auctionStatus(p, now) === "Ended" && bids[p.id]?.[0]?.bidder === ownBidder,
  );
  const wonTotal = wonAuctions.reduce((total, auction) => total + current(auction), 0);
  const buyerOrders = orders.filter((order) => order.buyerId === userId);
  const sellerOrders = orders.filter((order) => order.sellerId === userId);
  const history = bids[product.id] || [];
  const bidCount = Object.values(bids).reduce((n, b) => n + b.length, 0);
  const categoryStats = categories.slice(1).map((name) => ({
    name,
    count: items.filter((item) => item.category === name).length,
  }));
  const categoryColors = [
    "#8b5cf6",
    "#3b82f6",
    "#ec4899",
    "#f59e0b",
    "#14b8a6",
    "#f97316",
    "#e11d48",
    "#10b981",
    "#6366f1",
    "#06b6d4",
    "#a855f7",
    "#eab308",
  ];
  const auctionStatusStats = ["Live", "Upcoming", "Ended"].map((name) => ({
    name,
    count: items.filter((item) => auctionStatus(item, now) === name).length,
  }));
  const unreadNotificationCount = notifications.filter((notification) => !notification.read).length;
  const selectNavigation = (label: string) => {
    if (label === "Profile Settings") {
      setDashTab("Profile Settings");
      navigate("Dashboard");
      return;
    }
    if (label === "Notifications") {
      setDashTab("Notifications");
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, read: true })),
      );
      navigate("Dashboard");
      return;
    }
    navigate(label);
  };
  const openProfileSettings = () => {
    setDashTab("Profile Settings");
    navigate("Dashboard");
  };
  const addNotification = (notification: DemoNotification) => {
    if (seenNotificationIds.current.has(notification.id)) return;
    seenNotificationIds.current.add(notification.id);
    setNotifications((current) => [notification, ...current].slice(0, 50));
    setToast(notification.message);
  };
  const simulateOutbid = () => {
    const ownHighest = Math.max(
      0,
      ...history.filter((bid) => bid.bidder === ownBidder).map((bid) => bid.amount),
    );
    if (!ownHighest) {
      setError("Place a bid first to try the outbid notification demo.");
      return;
    }
    const sampleAmount = Math.max(
      current(product) + (product.increment || 50),
      ownHighest + (product.increment || 50),
    );
    const time = new Date().toISOString();
    const bid: Bid = { amount: sampleAmount, time, bidder: "Demo bidder" };
    demoBids.current[product.id] = [bid, ...(demoBids.current[product.id] || [])];
    setBids((current) => ({ ...current, [product.id]: [bid, ...(current[product.id] || [])] }));
    addNotification({
      id: `demo-outbid-${product.id}-${time}`,
      auctionId: product.id,
      title: "You’ve been outbid · Demo",
      message: `Demo bidder placed ${money(sampleAmount)} on ${product.title}. This is a sample alert, not a real bid.`,
      time,
      read: false,
    });
    setError("");
  };
  const browse = (cat = "All Categories") => {
    setCategory(cat);
    navigate("Explore Auctions");
  };
  const placeBid = () => {
    const amount = Number(bidAmount);
    if (auctionStatus(product, now) !== "Live") {
      setError(
        auctionStatus(product, now) === "Upcoming"
          ? "This auction has not started yet."
          : "This auction has ended.",
      );
      return;
    }
    if (!amount || amount < current(product) + (product.increment || 50)) {
      setError(`Enter at least ${money(current(product) + (product.increment || 50))}.`);
      return;
    }
    api<{ bid: Bid; extended: boolean; auction: Product }>(`/auctions/${product.id}/bids`, {
      method: "POST",
      body: JSON.stringify({ amount }),
    })
      .then((r) => {
        setBids((v) => ({ ...v, [product.id]: [r.bid, ...(v[product.id] || [])] }));
        if (r.extended) setItems((v) => v.map((p) => (p.id === product.id ? r.auction : p)));
        setToast(
          r.extended
            ? "Anti-sniping activated: 30 seconds added to the timer."
            : "Bid placed! You are the highest bidder.",
        );
        setError("");
        setBidAmount("");
      })
      .catch((e) => setError(e.message));
  };
  function Card({ item }: { item: Product }) {
    return (
      <article className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:-translate-y-1 hover:shadow-lg">
        <div className="relative bg-slate-100">
          <button
            className="block w-full text-left"
            onClick={() => open(item.id)}
            aria-label={`View ${item.title}`}
          >
            <Photo product={item} className="h-56 w-full" />
          </button>
          <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold">
            <span
              className={`h-1.5 w-1.5 rounded-full ${auctionStatus(item, now) === "Live" ? "bg-green-600" : "bg-slate-500"}`}
            />
            {auctionStatus(item, now)}
          </span>
          <button
            aria-label={`Watch ${item.title}`}
            aria-pressed={watchlist.includes(item.id)}
            onClick={() => toggleWatch(item.id)}
            className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 focus-visible:ring-2 focus-visible:ring-blue-500 ${watchlist.includes(item.id) ? "text-blue-600" : "text-slate-600"}`}
          >
            <Icon name="heart" />
          </button>
          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md bg-[#101828] px-2.5 py-1.5 text-xs font-medium text-white">
            <Icon name="clock" className="h-3.5 w-3.5" />
            {remaining(item.end, now)}
          </span>
        </div>
        <div className="p-4">
          <p className="mb-2 text-xs text-slate-600">{item.category}</p>
          <button
            className="text-left text-base font-semibold hover:text-blue-600"
            onClick={() => open(item.id)}
          >
            {item.title}
          </button>
          <div className="mt-4 flex items-end justify-between">
            <div>
              <p className="mb-1 text-xs text-slate-600">Current bid</p>
              <p className="text-xl font-bold">{money(current(item))}</p>
            </div>
            <span className="flex items-center gap-1 text-xs text-slate-600">
              <Icon name="users" className="h-3.5 w-3.5" />
              {item.bidders + (bids[item.id] ? 1 : 0)} bidders
            </span>
          </div>
          <button
            onClick={() => open(item.id)}
            className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-50 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {auctionStatus(item, now) === "Live" ? "Bid Now" : "View Auction"}
            <Icon name="arrow" className="h-4 w-4" />
          </button>
        </div>
      </article>
    );
  }
  const SectionHeading = ({
    eyebrow,
    title,
    description,
  }: {
    eyebrow?: string;
    title: string;
    description?: string;
  }) => (
    <div>
      {eyebrow && (
        <p className="mb-3 text-xs font-bold uppercase tracking-[.17em] text-blue-600">{eyebrow}</p>
      )}
      <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
      {description && <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>}
    </div>
  );
  return (
    <div className="relative isolate min-h-screen overflow-x-hidden bg-gradient-to-br from-indigo-50 via-sky-50 to-orange-50 font-sans text-[#101828]">
      {page === "Authentication" && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full bg-fuchsia-300/40 blur-3xl" />
          <div className="absolute -bottom-48 -left-32 h-[34rem] w-[34rem] rounded-full bg-cyan-300/40 blur-3xl" />
          <div className="absolute left-[43%] top-[35%] h-56 w-56 rounded-full bg-amber-200/50 blur-3xl" />
        </div>
      )}
      {page !== "Authentication" && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -right-36 top-12 h-[34rem] w-[34rem] rounded-full bg-fuchsia-300/25 blur-3xl" />
          <div className="absolute left-[18rem] top-[32rem] h-[28rem] w-[28rem] rounded-full bg-amber-300/20 blur-3xl" />
          <div className="absolute -bottom-48 right-[22%] h-[30rem] w-[30rem] rounded-full bg-cyan-300/25 blur-3xl" />
          <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(#a5b4fc_1px,transparent_1px)] [background-size:26px_26px]" />
        </div>
      )}
      {page !== "Authentication" && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-indigo-100 bg-white/90 px-5 py-6 shadow-xl shadow-indigo-950/5 backdrop-blur-xl lg:flex">
          <button
            onClick={() => navigate("Dashboard")}
            className="flex min-h-12 items-center gap-3 text-left"
            aria-label="AuctionX dashboard"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-500 text-white shadow-lg shadow-violet-500/25">
              <Icon name="gavel" />
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              Auction<span className="text-violet-600">X</span>
              <span className="mt-0.5 block text-[9px] font-bold tracking-[.22em] text-slate-400">
                COLLECT · BID · WIN
              </span>
            </span>
          </button>
          <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1" aria-label="Sidebar navigation">
            {navigation.map(([label, icon]) => (
              <button
                key={label}
                onClick={() => selectNavigation(label)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors ${
                  page === label ||
                  (label === "Profile Settings" &&
                    page === "Dashboard" &&
                    dashTab === "Profile Settings") ||
                  (label === "Notifications" &&
                    page === "Dashboard" &&
                    dashTab === "Notifications") ||
                  (page === "Home" && label === "Dashboard")
                    ? "bg-gradient-to-r from-violet-600 to-blue-500 text-white shadow-lg shadow-violet-500/20"
                    : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                <Icon name={icon} className="h-[18px] w-[18px]" />
                {label}
                {label === "Notifications" && unreadNotificationCount > 0 && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 p-4 text-white shadow-lg shadow-violet-500/20">
            <p className="text-xs font-medium text-violet-100">Your next find is waiting</p>
            <p className="mt-1 text-lg font-bold">{live.length} auctions live</p>
            <button
              onClick={() => browse()}
              className="mt-3 min-h-10 rounded-lg bg-white/15 px-3 text-xs font-semibold hover:bg-white/25"
            >
              Explore collection
            </button>
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
            <button
              onClick={openProfileSettings}
              aria-label="Open profile settings"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
                {user.slice(0, 1).toUpperCase() || "A"}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {user || "AuctionX member"}
                </span>
                <span className="block text-xs text-slate-500">Profile settings</span>
              </span>
            </button>
            <button
              onClick={logout}
              aria-label="Sign out"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            >
              <Icon name="arrow" className="rotate-180" />
            </button>
          </div>
        </aside>
      )}
      {page !== "Authentication" && (
        <header className="sticky top-0 z-20 border-b border-indigo-100 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate("Dashboard")}
              className="flex min-h-11 items-center gap-2 text-xl font-extrabold"
              aria-label="AuctionX dashboard"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-500 text-white">
                <Icon name="gavel" />
              </span>
              Auction<span className="-ml-2 text-violet-600">X</span>
            </button>
            <button
              aria-label="Toggle menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-700"
            >
              <Icon name="menu" />
            </button>
          </div>
          {menu && (
            <nav className="grid gap-1 pt-3" aria-label="Mobile sidebar navigation">
              {navigation.map(([label, icon]) => (
                <button
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-violet-50"
                  key={label}
                  onClick={() => selectNavigation(label)}
                >
                  <Icon name={icon} className="h-4 w-4" />
                  {label}
                  {label === "Notifications" && unreadNotificationCount > 0 && (
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>
              ))}
              <button
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                onClick={logout}
              >
                Sign out
              </button>
            </nav>
          )}
        </header>
      )}
      <div className={page === "Authentication" ? "relative z-10" : "relative z-10 lg:pl-64"}>
        {page === "Home" && (
          <>
            <section className="relative overflow-hidden bg-white">
              <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-[1fr_1fr] lg:px-10 lg:py-17">
                <div className="relative z-10">
                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                    THE NEXT GENERATION OF AUCTIONS
                  </div>
                  <h1 className="text-5xl font-bold leading-[1.12] tracking-[-.055em] md:text-6xl lg:text-[68px]">
                    Bid Smart.
                    <br />
                    <span className="text-blue-600">Win Big.</span>
                  </h1>
                  <p className="mt-6 max-w-md text-base leading-7 text-slate-600">
                    Discover extraordinary items. Compete in real time.
                    <br className="hidden md:block" /> Experience fair, transparent auctions where
                    every
                    <br className="hidden xl:block" /> bid brings you closer to something
                    exceptional.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <button
                      className={`${primary} flex items-center gap-3 px-6`}
                      onClick={() => browse()}
                    >
                      Explore Auctions
                      <Icon name="arrow" className="h-4 w-4" />
                    </button>
                    <button
                      className={`${secondary} px-6`}
                      onClick={() => navigate("Sell an Item")}
                    >
                      Start Selling
                    </button>
                  </div>
                  <div className="mt-9 flex flex-wrap items-center gap-5 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Icon name="shield" className="h-4 w-4 text-blue-600" />
                      Secure bidding
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Icon name="bolt" className="h-4 w-4 text-blue-600" />
                      Real-time updates
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Icon name="check" className="h-4 w-4 text-blue-600" />
                      No last-second surprises
                    </span>
                  </div>
                </div>
                <div className="relative pb-6 pl-0 lg:pl-4">
                  <div className="relative overflow-hidden rounded-2xl bg-[#0c1520]">
                    <Photo
                      product={{ ...products[0], image: heroWatchImage }}
                      className="h-[390px] w-full md:h-[430px]"
                    />
                    <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/20 bg-[#182333] px-3 py-2 text-xs font-semibold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#f5b544]" />
                      THE COLLECTOR'S EDIT
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#080e19] to-transparent px-6 pb-6 pt-14 text-white">
                      <p className="text-xs tracking-wider text-slate-300">
                        TIMELESS CRAFTSMANSHIP
                      </p>
                      <p className="mt-2 text-xl font-semibold">An icon. A new chapter.</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm text-slate-300">
                          Exceptional watches, extraordinary value.
                        </span>
                        <button
                          onClick={() => open(1)}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900"
                          aria-label="Explore featured watch"
                        >
                          <Icon name="arrow" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="absolute -bottom-1 left-4 flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-5 py-3 shadow-lg lg:-left-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-green-700">
                      <Icon name="shield" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">A fair chance. Every time.</p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Powered by anti-sniping protection
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <section className="border-y border-slate-200 bg-white">
              <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-7 md:grid-cols-4 lg:px-10">
                {[
                  [`${live.length}`, "Live auctions", "gavel"],
                  [
                    String(items.reduce((n, p) => n + p.bidders, 0)),
                    "Auction participants",
                    "users",
                  ],
                  [`${items.length}`, "Curated discoveries", "bag"],
                  ["100%", "Transparent bidding", "shield"],
                ].map(([value, label, icon]) => (
                  <div
                    key={label}
                    className="flex items-center justify-center gap-3 md:border-r md:border-slate-100 md:last:border-0"
                  >
                    <Icon name={icon} className="h-7 w-7 text-blue-600" />
                    <div>
                      <p className="text-2xl font-bold">{value}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="mx-auto max-w-7xl px-6 py-14 lg:px-10">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <SectionHeading
                  eyebrow="DISCOVER YOUR NEXT GREAT FIND"
                  title="Featured live auctions"
                  description="Extraordinary items. Open for bidding. Make your move."
                />
                <button
                  onClick={() => browse()}
                  className="flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-600"
                >
                  View all auctions
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                {live.slice(0, 4).map((p) => (
                  <Card item={p} key={p.id} />
                ))}
              </div>
            </section>
            <section className="mx-auto max-w-7xl px-6 pb-15 lg:px-10">
              <div className="mb-7 flex items-end justify-between">
                <SectionHeading
                  title="Find your kind of extraordinary"
                  description="Explore a world of possibilities, one category at a time."
                />
                <button
                  onClick={() => navigate("Categories")}
                  className="hidden min-h-11 items-center gap-2 text-sm font-semibold text-blue-600 md:flex"
                >
                  All categories
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
                {categories.slice(1).map((c) => (
                  <button
                    onClick={() => browse(c)}
                    key={c}
                    className="group rounded-xl border border-slate-200 bg-white p-6 text-center transition hover:border-blue-300 hover:shadow-md"
                  >
                    <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-100">
                      <Icon name={categoryIcons[c] || "gavel"} className="h-6 w-6" />
                    </span>
                    <span className="block text-sm font-semibold">{c}</span>
                    <span className="mt-1 block text-xs text-slate-600">
                      {items.filter((p) => p.category === c).length} auctions
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <section className="mx-auto max-w-7xl px-6 py-15 lg:px-10">
              <div className="grid items-center gap-10 rounded-2xl bg-[#101828] p-8 text-white md:grid-cols-[1fr_1.2fr] md:p-12">
                <div>
                  <p className="text-xs font-semibold tracking-[.18em] text-[#f5b544]">
                    BUILT FOR A BETTER BID
                  </p>
                  <h2 className="mt-4 text-3xl font-bold tracking-tight">
                    Great auctions.
                    <br />
                    Even greater peace of mind.
                  </h2>
                  <p className="mt-4 text-sm leading-6 text-slate-300">
                    A level playing field, from the first bid to the final second. That's the
                    AuctionX difference.
                  </p>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  {[
                    [
                      "shield",
                      "Anti-sniping protection",
                      "Last-second bids extend the timer. Everyone gets a fair chance.",
                    ],
                    [
                      "users",
                      "Your identity stays yours",
                      "Anonymous bidder IDs keep your personal information private.",
                    ],
                    [
                      "bolt",
                      "Never miss a moment",
                      "Instant bid updates and live countdowns keep you in control.",
                    ],
                    [
                      "check",
                      "Complete transparency",
                      "See every bid and timestamp. No hidden moves.",
                    ],
                  ].map(([icon, title, desc]) => (
                    <div key={title}>
                      <Icon name={icon} className="mb-3 text-[#f5b544]" />
                      <h3 className="text-sm font-semibold">{title}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-300">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
        {page === "Explore Auctions" && (
          <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
            <SectionHeading
              eyebrow="THE EXTRAORDINARY AWAITS"
              title="Explore auctions"
              description="Discover something worth bidding for."
            />
            <div className="mt-8 flex flex-col gap-4 md:flex-row">
              <div className="relative min-w-0 flex-1">
                <Icon name="search" className="absolute left-4 top-3.5 text-slate-600" />
                <input
                  aria-label="Search auctions"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search for your next great find..."
                  className={`${field} pl-12`}
                />
              </div>
              <select
                aria-label="Sort auctions"
                className={`${field} md:w-52`}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {["Ending soon", "Price: low to high", "Price: high to low"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="mt-7 grid gap-7 lg:grid-cols-[210px_1fr]">
              <aside className="self-start rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold">Filters</h3>
                <label className="mt-6 block text-sm font-medium">
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${field} mt-2`}
                  >
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="mt-5 block text-sm font-medium">
                  Maximum price
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className={`${field} mt-2`}
                    placeholder="No limit"
                  />
                </label>
                <button
                  onClick={() => {
                    setCategory("All Categories");
                    setMaxPrice("");
                    setSearch("");
                  }}
                  className="mt-4 min-h-11 text-sm font-semibold text-blue-600"
                >
                  Reset filters
                </button>
              </aside>
              <div className="min-w-0">
                <div className="mb-6 flex gap-6 border-b border-slate-200" role="tablist">
                  {["Live", "Upcoming", "Ended"].map((s) => (
                    <button
                      key={s}
                      role="tab"
                      aria-selected={status === s}
                      onClick={() => setStatus(s)}
                      className={`min-h-11 border-b-2 px-2 text-sm font-semibold ${status === s ? "border-blue-600 text-blue-600" : "border-transparent text-slate-600"}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {(() => {
                    const filtered = items
                      .filter(
                        (p) =>
                          auctionStatus(p, now) === status &&
                          (category === "All Categories" || p.category === category) &&
                          p.title.toLowerCase().includes(search.toLowerCase()) &&
                          (!maxPrice || current(p) <= Number(maxPrice)),
                      )
                      .sort((a, b) =>
                        sort === "Ending soon"
                          ? a.end - b.end
                          : sort === "Price: low to high"
                            ? current(a) - current(b)
                            : current(b) - current(a),
                      );
                    return filtered.length ? (
                      filtered.map((p) => <Card key={p.id} item={p} />)
                    ) : (
                      <p className="col-span-full rounded-xl bg-white p-10 text-center text-sm text-slate-600">
                        No auctions match these filters. Try another category or price.
                      </p>
                    );
                  })()}
                </div>
              </div>
            </div>
          </main>
        )}
        {page === "Details" && (
          <main className="mx-auto max-w-7xl px-6 py-10 lg:px-10">
            <button onClick={() => browse()} className="mb-6 min-h-11 text-sm text-slate-600">
              ← Back to auctions / {product.category}
            </button>
            <div className="grid gap-10 lg:grid-cols-2">
              <div>
                <Photo
                  product={
                    gallery === 1 ? { ...product, image: heroWatchImage } : product
                  }
                  className="h-96 w-full rounded-2xl md:h-[490px]"
                />
                <div className="mt-4 flex gap-3">
                  {[0, 1].slice(0, product.category === "Watches" ? 2 : 1).map((i) => (
                    <button
                      key={i}
                      aria-label={`Product image ${i + 1}`}
                      aria-pressed={gallery === i}
                      onClick={() => setGallery(i)}
                      className={`overflow-hidden rounded-lg border-2 ${gallery === i ? "border-blue-600" : "border-transparent"}`}
                    >
                      <Photo
                        product={
                          i === 1 ? { ...product, image: heroWatchImage } : product
                        }
                        className="h-20 w-24"
                      />
                    </button>
                  ))}
                </div>
                <h2 className="mt-8 text-xl font-bold">The details make the difference</h2>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {product.description ||
                    `Discover this exceptional ${product.title}, carefully selected for our curated auction collection. Beautifully maintained with distinctive craftsmanship and timeless appeal. Includes the item as pictured. This is a sample auction for demonstration purposes.`}
                </p>
                <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-semibold">Seller · The Curated Collection</p>
                  <p className="mt-2 text-sm text-slate-600">
                    Verified demo seller · Condition: Excellent
                  </p>
                </div>
              </div>
              <div>
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    isWonByUser ? "bg-emerald-100 text-emerald-800" : "bg-green-50 text-green-800"
                  }`}
                >
                  {isWonByUser
                    ? "You won this auction"
                    : auctionStatus(product, now) === "Ended"
                      ? "Auction ended"
                      : auctionStatus(product, now) + " auction"}
                </span>
                <h1 className="mt-5 text-3xl font-bold tracking-tight md:text-4xl">
                  {product.title}
                </h1>
                <p className="mt-3 text-sm text-slate-600">
                  Lot #{String(product.id).padStart(4, "0")} · {product.category}
                </p>
                <div className="mt-7 rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-slate-600">Current highest bid</p>
                      <p className="mt-2 text-4xl font-bold">{money(current(product))}</p>
                    </div>
                    <button
                      aria-label="Add to watchlist"
                      aria-pressed={watchlist.includes(product.id)}
                      onClick={() => toggleWatch(product.id)}
                      className={secondary}
                    >
                      <Icon name="heart" />
                    </button>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">
                    Starting price {money(product.price)} ·{" "}
                    {product.bidders + (history.length ? 1 : 0)} bidders
                  </p>
                  <div className="my-5 border-y border-slate-100 py-5">
                    <p className="flex items-center gap-2 text-sm text-slate-600">
                      <Icon name="clock" />
                      Time remaining
                    </p>
                    <p
                      className={`mt-2 font-mono text-3xl font-semibold ${product.end - now < 30000 ? "text-red-700" : "text-slate-900"}`}
                      aria-live="off"
                    >
                      {remaining(product.end, now)}
                    </p>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      placeBid();
                    }}
                  >
                    <label className="text-sm font-medium" htmlFor="bid">
                      Your bid · Minimum {money(current(product) + (product.increment || 50))}
                    </label>
                    <input
                      id="bid"
                      className={`${field} mt-2`}
                      type="number"
                      step="1"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder={String(current(product) + (product.increment || 50))}
                    />
                    <button
                      disabled={auctionStatus(product, now) !== "Live"}
                      className={`${primary} mt-3 w-full disabled:cursor-not-allowed disabled:bg-slate-600`}
                    >
                      Place Bid
                    </button>
                    {error && (
                      <p role="alert" className="mt-3 text-sm text-red-700">
                        {error}
                      </p>
                    )}
                  </form>
                  <p className="mt-3 text-center text-xs text-slate-600">
                    Interactive demo · No real payments or purchases
                  </p>
                  <a
                    href="#bid-history"
                    className="mt-3 block text-center text-sm font-semibold text-violet-700 underline underline-offset-4"
                  >
                    View bid history ({history.length})
                  </a>
                  {history.some((bid) => bid.bidder === ownBidder) && (
                    <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 p-4">
                      <p className="text-sm font-semibold text-violet-900">
                        Try an outbid notification
                      </p>
                      <p className="mt-1 text-xs leading-5 text-violet-800">
                        Simulate a higher competing bid to test the notification and bid history. No
                        real bid is created.
                      </p>
                      <button
                        type="button"
                        onClick={simulateOutbid}
                        className="mt-2 min-h-10 text-sm font-bold text-violet-700 underline underline-offset-4"
                      >
                        Simulate another bidder
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <Icon name="shield" />
                    Anti-sniping protection is active
                  </p>
                  <p className="mt-2 text-sm leading-6 text-amber-900">
                    If a bid is placed during the final 30 seconds, the auction automatically
                    extends by another 30 seconds.
                  </p>
                  <button
                    onClick={() => {
                      setItems((v) =>
                        v.map((p) =>
                          p.id === selected ? { ...p, status: "Live", end: Date.now() + 25000 } : p,
                        ),
                      );
                      setToast("Demo: timer set to 25 seconds. Place a bid to see the extension.");
                    }}
                    className="mt-2 min-h-11 text-sm font-semibold text-blue-700 underline underline-offset-4"
                  >
                    Try the final-30-seconds demo
                  </button>
                </div>
              </div>
            </div>
            <section
              id="bid-history"
              className="mt-12 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-xl font-bold">Bid history</h2>
              <p className="mt-2 text-sm text-slate-600">
                Bidders are identified only by anonymous IDs. The highest bid appears first.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead className="border-b text-slate-600">
                    <tr>
                      {["Bidder", "Bid amount", "Timestamp", "Status"].map((h) => (
                        <th className="py-4 font-medium" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {history.length ? (
                      history.map((b, i) => (
                        <tr
                          key={i}
                          className={i === 0 ? "bg-blue-50" : "border-t border-slate-100"}
                        >
                          <td className="py-4 pl-2">{b.bidder}</td>
                          <td className="font-semibold">{money(b.amount)}</td>
                          <td>{new Date(b.time).toLocaleTimeString()}</td>
                          <td>{i === 0 ? "Highest bid" : "Outbid"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-4 pl-2">—</td>
                        <td className="font-semibold">{money(product.price)}</td>
                        <td>—</td>
                        <td>Starting price</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </main>
        )}
        {page === "Authentication" && (
          <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-6 py-10 lg:grid-cols-[1fr_.85fr]">
            <section className="relative order-2 hidden min-h-[620px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-700 via-violet-600 to-fuchsia-500 p-10 text-white shadow-2xl shadow-violet-950/20 lg:order-1 lg:flex lg:flex-col lg:justify-between">
              <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border-[36px] border-white/10" />
              <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-cyan-300/20 blur-2xl" />
              <div className="relative z-10">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold tracking-[.15em]">
                  <span className="h-2 w-2 rounded-full bg-amber-300" />
                  THE COLLECTOR'S CLUB
                </span>
                <h2 className="mt-8 max-w-md text-5xl font-extrabold leading-tight tracking-tight">
                  Find the things that feel like <span className="text-amber-200">you.</span>
                </h2>
                <p className="mt-5 max-w-sm text-sm leading-7 text-indigo-100">
                  Rare pieces, real-time bidding, and a fair chance at every great find.
                </p>
              </div>
              <div className="relative z-10 grid grid-cols-[1.2fr_.8fr] items-end gap-4">
                <div className="overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-md">
                  <Photo product={products[0]} className="h-48 w-full rounded-xl" />
                  <div className="flex items-center justify-between px-2 py-3">
                    <div>
                      <p className="text-xs text-indigo-100">FEATURED LOT</p>
                      <p className="mt-1 text-sm font-bold">{products[0].title}</p>
                    </div>
                    <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-indigo-950">
                      LIVE
                    </span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/20 bg-white/15 p-4 backdrop-blur-md">
                    <p className="text-2xl font-extrabold">10×</p>
                    <p className="mt-1 text-xs text-indigo-100">curated finds in every category</p>
                  </div>
                  <div className="rounded-2xl border border-white/20 bg-white/15 p-4 backdrop-blur-md">
                    <Icon name="shield" className="mb-2 text-amber-200" />
                    <p className="text-xs font-semibold">Fair bidding, always</p>
                    <p className="mt-1 text-[11px] leading-5 text-indigo-100">
                      Anti-sniping protection built in.
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <div className="order-1 rounded-[2rem] border border-white/70 bg-white/90 p-8 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl sm:p-10 lg:order-2">
              <div className="mb-8 flex items-center gap-3 lg:hidden">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-500 text-white">
                  <Icon name="gavel" />
                </span>
                <span className="text-xl font-extrabold">
                  Auction<span className="text-violet-600">X</span>
                </span>
              </div>
              <p className="mb-3 text-xs font-semibold tracking-widest text-violet-600">
                YOUR NEXT WIN STARTS HERE
              </p>
              <h1 className="text-3xl font-extrabold tracking-tight">
                {auth === "Login"
                  ? "Welcome back."
                  : auth === "Sign Up"
                    ? "Join AuctionX."
                    : "Forgot password?"}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Sign in to your account to discover auctions and manage your bids.
              </p>
              <form
                className="mt-7 space-y-5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (auth === "Forgot Password") {
                    setToast("Password reset is not configured on this server.");
                    setAuth("Login");
                    return;
                  }
                  try {
                    const result = await api<{
                      token: string;
                      user: { id: string; name: string; email: string };
                    }>(`/auth`, {
                      method: "POST",
                      body: JSON.stringify({
                        email: f.get("email"),
                        password: f.get("password"),
                        name: auth === "Sign Up" ? f.get("name") : undefined,
                      }),
                    });
                    localStorage.setItem(tokenKey, result.token);
                    setUser(result.user.name);
                    setUserId(result.user.id);
                    setUserEmail(result.user.email);
                    const state = await api<{
                      watchlist: number[];
                      bids: Record<number, Bid[]>;
                      auctions: Product[];
                    }>("/state");
                    setWatchlist(state.watchlist);
                    setBids(state.bids);
                    setItems(state.auctions);
                    setToast(auth === "Sign Up" ? "Account created." : "Welcome back.");
                    navigate("Dashboard");
                  } catch (error) {
                    setError(error instanceof Error ? error.message : "Sign in failed.");
                  }
                }}
              >
                {auth === "Sign Up" && (
                  <label className="block text-sm font-medium">
                    Full name
                    <input
                      name="name"
                      autoComplete="name"
                      required
                      className={`${field} mt-2`}
                      placeholder="Your name"
                    />
                  </label>
                )}
                <label className="block text-sm font-medium">
                  Email address
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className={`${field} mt-2`}
                    placeholder="you@example.com"
                  />
                </label>
                {auth !== "Forgot Password" && (
                  <label className="block text-sm font-medium">
                    Password
                    <input
                      name="password"
                      type="password"
                      autoComplete={auth === "Sign Up" ? "new-password" : "current-password"}
                      minLength={8}
                      required
                      className={`${field} mt-2`}
                      placeholder="At least 8 characters"
                    />
                  </label>
                )}
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <button className={`${primary} w-full`}>
                  {auth === "Forgot Password"
                    ? "Request reset"
                    : auth === "Sign Up"
                      ? "Create account"
                      : "Log in"}
                </button>
              </form>
              <div className="mt-4 flex flex-wrap justify-between gap-3">
                {[auth === "Login" ? "Sign Up" : "Login", "Forgot Password"].map((a) => (
                  <button
                    onClick={() => {
                      setAuth(a);
                      setError("");
                    }}
                    key={a}
                    className="min-h-11 text-sm font-medium text-blue-600"
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
          </main>
        )}
        {page === "Demo Checkout" && (
          <main className="mx-auto max-w-6xl px-6 py-10 lg:px-10 lg:py-12">
            <button
              onClick={() => {
                setDashTab("Won Auctions");
                navigate("Dashboard");
              }}
              className="mb-6 min-h-11 text-sm font-medium text-slate-600 hover:text-violet-700"
            >
              ← Back to won auctions
            </button>
            <SectionHeading
              eyebrow="DEMO CHECKOUT"
              title="Confirm your delivery details"
              description="This sample checkout simulates payment. Your delivery details will appear in the seller’s Sales & Shipping tab."
            />
            {isWonByUser &&
            product.sellerId &&
            !orders.some((order) => order.auctionId === product.id && order.buyerId === userId) ? (
              <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.2fr_.8fr]">
                <form
                  className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const values = new FormData(e.currentTarget);
                    const createdAt = Date.now();
                    const order: DemoOrder = {
                      id: `demo-order-${product.id}-${createdAt}`,
                      auctionId: product.id,
                      buyerId: userId,
                      sellerId: product.sellerId,
                      amount: current(product),
                      placedAt: new Date(createdAt).toISOString(),
                      trackingNumber: "",
                      status: "Awaiting seller shipment",
                      shipping: {
                        recipient: String(values.get("recipient") || "").trim(),
                        email: String(values.get("shippingEmail") || "").trim(),
                        address: String(values.get("address") || "").trim(),
                        city: String(values.get("city") || "").trim(),
                        postalCode: String(values.get("postalCode") || "").trim(),
                      },
                    };
                    setOrders((current) => [order, ...current]);
                    setDashTab("Orders & Tracking");
                    setToast("Demo order confirmed. No payment was taken.");
                    navigate("Dashboard");
                  }}
                >
                  <h2 className="text-xl font-bold">Delivery information</h2>
                  <label className="block text-sm font-medium">
                    Recipient name
                    <input
                      name="recipient"
                      required
                      defaultValue={user}
                      autoComplete="name"
                      className={`${field} mt-2`}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Contact email
                    <input
                      name="shippingEmail"
                      type="email"
                      required
                      defaultValue={userEmail}
                      autoComplete="email"
                      className={`${field} mt-2`}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Delivery address
                    <input
                      name="address"
                      required
                      autoComplete="street-address"
                      className={`${field} mt-2`}
                      placeholder="Street address"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium">
                      City
                      <input
                        name="city"
                        required
                        autoComplete="address-level2"
                        className={`${field} mt-2`}
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Postal code
                      <input
                        name="postalCode"
                        required
                        autoComplete="postal-code"
                        className={`${field} mt-2`}
                      />
                    </label>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-bold text-amber-900">Payment simulation</p>
                    <p className="mt-1 text-sm leading-6 text-amber-800">
                      Demo payment only — no card details are requested and no money is charged.
                    </p>
                  </div>
                  <button className={`${primary} w-full`}>Confirm demo order</button>
                </form>
                <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    YOU WON
                  </p>
                  <Photo product={product} className="mt-4 h-56 w-full rounded-xl" />
                  <h2 className="mt-4 text-xl font-bold">{product.title}</h2>
                  <p className="mt-2 text-sm text-slate-600">{product.category}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-sm text-slate-600">Winning bid</span>
                    <strong className="text-xl">{money(current(product))}</strong>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-slate-500">
                    Your order and address are stored only in this browser for the demonstration.
                  </p>
                </aside>
              </div>
            ) : (
              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <h2 className="text-xl font-bold">Checkout isn’t available for this auction</h2>
                <p className="mt-2 text-sm text-slate-600">
                  {!isWonByUser
                    ? "Demo checkout is only available after you win an auction."
                    : !product.sellerId
                      ? "This curated sample listing has no seller account to fulfill shipping. Use a listing created by a seller account."
                      : "Each win can only be checked out once."}
                </p>
                <button
                  onClick={() => {
                    setDashTab(
                      orders.some(
                        (order) => order.auctionId === product.id && order.buyerId === userId,
                      )
                        ? "Orders & Tracking"
                        : "Won Auctions",
                    );
                    navigate("Dashboard");
                  }}
                  className={`${primary} mt-5`}
                >
                  {orders.some(
                    (order) => order.auctionId === product.id && order.buyerId === userId,
                  )
                    ? "View order tracking"
                    : "Back to won auctions"}
                </button>
              </div>
            )}
          </main>
        )}
        {page === "Sell an Item" && (
          <main className="mx-auto max-w-3xl px-6 py-12">
            <SectionHeading
              eyebrow="MAKE ROOM FOR SOMEONE'S NEXT GREAT FIND"
              title="Sell something extraordinary"
              description="Create an auction in this browser. Listings are saved locally, not published online."
            />
            <form
              className="mt-8 grid gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2 md:p-8"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const start = new Date(String(f.get("start"))).getTime();
                const end = new Date(String(f.get("end"))).getTime();
                if (end <= start || end <= Date.now()) {
                  setError("End time must be after the start time and in the future.");
                  return;
                }
                const file = f.get("image") as File;
                const submit = async (image: string) => {
                  try {
                    const auction = await api<Product>("/auctions", {
                      method: "POST",
                      body: JSON.stringify({
                        title: f.get("title"),
                        description: f.get("description"),
                        increment: f.get("increment"),
                        category: f.get("category"),
                        price: f.get("price"),
                        image,
                        start,
                        end,
                      }),
                    });
                    setItems((v) => [...v, auction]);
                    setToast("Auction published.");
                    setDashTab("My Auctions");
                    navigate("Dashboard");
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Could not publish auction.");
                  }
                };
                if (file?.size) {
                  if (file.size > 2000000) {
                    setError("Please choose an image smaller than 2 MB.");
                    return;
                  }
                  const r = new FileReader();
                  r.onload = () => submit(String(r.result));
                  r.readAsDataURL(file);
                } else submit("photo-1547996160-81dfa63595aa");
              }}
            >
              <label className="text-sm font-medium md:col-span-2">
                Product title
                <input
                  name="title"
                  required
                  className={`${field} mt-2`}
                  placeholder="What are you selling?"
                />
              </label>
              <label className="text-sm font-medium md:col-span-2">
                Description
                <textarea
                  name="description"
                  required
                  rows={4}
                  className={`${field} mt-2`}
                  placeholder="Tell bidders what makes it special"
                />
              </label>
              <label className="text-sm font-medium">
                Category
                <select name="category" className={`${field} mt-2`}>
                  {categories.slice(1).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Starting price ($)
                <input name="price" type="number" min="1" required className={`${field} mt-2`} />
              </label>
              <label className="text-sm font-medium">
                Minimum increment ($)
                <input
                  name="increment"
                  type="number"
                  min="1"
                  defaultValue="50"
                  required
                  className={`${field} mt-2`}
                />
              </label>
              <label className="text-sm font-medium">
                Product image (up to 2 MB)
                <input name="image" type="file" accept="image/*" className={`${field} mt-2`} />
              </label>
              {["start", "end"].map((t) => (
                <label key={t} className="text-sm font-medium capitalize">
                  Auction {t} time
                  <input name={t} required type="datetime-local" className={`${field} mt-2`} />
                </label>
              ))}
              {error && (
                <p role="alert" className="text-sm text-red-700 md:col-span-2">
                  {error}
                </p>
              )}
              <button className={`${primary} md:col-span-2`}>Submit Auction</button>
            </form>
          </main>
        )}
        {page === "Dashboard" && (
          <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
            <SectionHeading
              eyebrow="YOUR AUCTIONX"
              title={`Welcome back, ${user || "collector"}.`}
              description="Your bids, discoveries, and next great wins — all in one place."
            />
            <p className="mt-3 text-xs text-slate-600">
              Browser-only demo. Buyer and seller order updates sync in this browser, not across
              devices.
            </p>
            <div className="my-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {[
                {
                  label: "Live auctions",
                  value: live.length,
                  colors: "from-violet-600 to-indigo-500",
                  icon: "gavel",
                },
                {
                  label: "Curated finds",
                  value: items.length,
                  colors: "from-sky-500 to-blue-600",
                  icon: "bag",
                },
                {
                  label: "Bids placed",
                  value: bidCount,
                  colors: "from-fuchsia-500 to-pink-600",
                  icon: "chart",
                },
                {
                  label: "Saved finds",
                  value: watchlist.length,
                  colors: "from-amber-500 to-orange-500",
                  icon: "heart",
                },
                {
                  label: "Orders",
                  value: buyerOrders.length,
                  colors: "from-emerald-500 to-teal-600",
                  icon: "bag",
                },
              ].map(({ label, value, colors, icon }) => (
                <div
                  key={label}
                  className={`rounded-2xl bg-gradient-to-br ${colors} p-5 text-white shadow-lg shadow-indigo-950/10`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white/85">{label}</p>
                    <Icon name={icon} className="text-white/80" />
                  </div>
                  <p className="mt-4 text-3xl font-extrabold">{value}</p>
                </div>
              ))}
            </div>
            <div
              role="tablist"
              className="my-8 flex gap-5 overflow-x-auto border-b border-slate-200"
            >
              {[
                "My Active Bids",
                "My Auctions",
                "Sales & Shipping",
                "Won Auctions",
                "Watchlist",
                "Bidding History",
                "Orders & Tracking",
                "Notifications",
                "Profile Settings",
              ].map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={dashTab === t}
                  onClick={() => {
                    setDashTab(t);
                    if (t === "Notifications") {
                      setNotifications((current) =>
                        current.map((notification) => ({ ...notification, read: true })),
                      );
                    }
                  }}
                  className={`min-h-12 shrink-0 border-b-2 text-sm font-semibold ${dashTab === t ? "border-blue-600 text-blue-600" : "border-transparent text-slate-600"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {dashTab === "Profile Settings" ? (
              <div className="max-w-2xl space-y-6">
                <form
                  className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      const result = await api<{ user: { name: string; email: string } }>(
                        "/profile",
                        {
                          method: "PATCH",
                          body: JSON.stringify({ name: user }),
                        },
                      );
                      setUser(result.user.name);
                      setUserEmail(result.user.email);
                      setProfileError("");
                      setToast("Profile saved.");
                    } catch (e) {
                      setProfileError(
                        e instanceof Error ? e.message : "Could not save your profile.",
                      );
                    }
                  }}
                >
                  <div>
                    <h2 className="text-lg font-bold">Account information</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Manage the name and email address associated with your account.
                    </p>
                  </div>
                  <label className="block text-sm font-medium">
                    Display name
                    <input
                      required
                      value={user}
                      onChange={(e) => setUser(e.target.value)}
                      className={`${field} mt-2`}
                      autoComplete="name"
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Email address
                    <input
                      type="email"
                      value={userEmail}
                      readOnly
                      className={`${field} mt-2 cursor-not-allowed bg-slate-50 text-slate-600`}
                      autoComplete="email"
                    />
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      Your email is used to sign in and can’t be changed here.
                    </span>
                  </label>
                  {profileError && (
                    <p role="alert" className="text-sm text-red-700">
                      {profileError}
                    </p>
                  )}
                  <button className={primary}>Save profile</button>
                </form>

                <form
                  className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const values = new FormData(form);
                    const currentPassword = String(values.get("currentPassword") || "");
                    const newPassword = String(values.get("newPassword") || "");
                    const confirmPassword = String(values.get("confirmPassword") || "");
                    if (newPassword !== confirmPassword) {
                      setPasswordError("New password and confirmation do not match.");
                      return;
                    }
                    if (newPassword === currentPassword) {
                      setPasswordError(
                        "Choose a new password different from your current password.",
                      );
                      return;
                    }
                    try {
                      await api<{ ok: boolean }>("/profile/password", {
                        method: "PATCH",
                        body: JSON.stringify({ currentPassword, newPassword }),
                      });
                      form.reset();
                      setPasswordError("");
                      setToast("Password updated.");
                    } catch (e) {
                      setPasswordError(
                        e instanceof Error ? e.message : "Could not update your password.",
                      );
                    }
                  }}
                >
                  <div>
                    <h2 className="text-lg font-bold">Change password</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Enter your current password, then choose a new one with at least 8 characters.
                    </p>
                  </div>
                  <label className="block text-sm font-medium">
                    Current password
                    <input
                      name="currentPassword"
                      type="password"
                      required
                      autoComplete="current-password"
                      className={`${field} mt-2`}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    New password
                    <input
                      name="newPassword"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className={`${field} mt-2`}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Confirm new password
                    <input
                      name="confirmPassword"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className={`${field} mt-2`}
                    />
                  </label>
                  {passwordError && (
                    <p role="alert" className="text-sm text-red-700">
                      {passwordError}
                    </p>
                  )}
                  <button className={secondary}>Update password</button>
                </form>
                <button type="button" className={secondary} onClick={logout}>
                  Log out
                </button>
              </div>
            ) : dashTab === "Notifications" ? (
              <div className="space-y-3">
                {notifications.length ? (
                  notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() => {
                        setNotifications((current) =>
                          current.map((item) =>
                            item.id === notification.id ? { ...item, read: true } : item,
                          ),
                        );
                        open(notification.auctionId);
                      }}
                      className={`flex w-full items-start gap-4 rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                        notification.read
                          ? "border-slate-200 bg-white"
                          : "border-violet-200 bg-gradient-to-r from-violet-50 to-sky-50"
                      }`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-500 text-white">
                        <Icon name="bell" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">
                          {notification.title}
                          {!notification.read && (
                            <span className="h-2 w-2 rounded-full bg-rose-500" />
                          )}
                        </span>
                        <span className="mt-1 block text-sm leading-6 text-slate-600">
                          {notification.message}
                        </span>
                        <span className="mt-2 block text-xs text-slate-400">
                          {new Date(notification.time).toLocaleString()}
                        </span>
                      </span>
                      <Icon name="arrow" className="mt-2 h-4 w-4 text-violet-500" />
                    </button>
                  ))
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                      <Icon name="bell" />
                    </span>
                    <h3 className="mt-4 font-semibold">You’re all caught up.</h3>
                    <p className="mt-2 text-sm text-slate-600">
                      Place a bid to get an alert here if another bidder outbids you.
                    </p>
                  </div>
                )}
              </div>
            ) : dashTab === "Orders & Tracking" ? (
              <section className="space-y-5">
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 via-white to-emerald-50 p-6">
                  <h2 className="text-xl font-bold">Your orders</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Follow the seller’s demo shipping updates after they add carrier and tracking
                    details. Payment is simulated; no real charge or delivery is involved.
                  </p>
                </div>
                {buyerOrders.length ? (
                  buyerOrders.map((order) => {
                    const orderProduct = items.find((item) => item.id === order.auctionId);
                    const stageIndex = demoOrderStages.indexOf(order.status);
                    return (
                      <article
                        key={order.id}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                      >
                        <div className="grid gap-6 p-5 md:grid-cols-[180px_1fr] md:p-6">
                          {orderProduct && (
                            <Photo
                              product={orderProduct}
                              className="h-40 w-full rounded-xl md:h-full"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                  Demo order · {order.status}
                                </p>
                                <h3 className="mt-2 text-xl font-bold">
                                  {orderProduct?.title || "Auction item"}
                                </h3>
                              </div>
                              <span className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
                                {money(order.amount)}
                              </span>
                            </div>
                            <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                              <p>
                                <span className="font-semibold text-slate-800">Carrier:</span>{" "}
                                {order.carrier || "Awaiting seller"}
                              </p>
                              <p>
                                <span className="font-semibold text-slate-800">Tracking:</span>{" "}
                                {order.trackingNumber || "Not added yet"}
                              </p>
                              <p>
                                <span className="font-semibold text-slate-800">Payment:</span> Demo
                                payment · no charge
                              </p>
                              <p>
                                <span className="font-semibold text-slate-800">Ordered:</span>{" "}
                                {new Date(order.placedAt).toLocaleDateString()}
                              </p>
                              <p>
                                <span className="font-semibold text-slate-800">Email:</span>{" "}
                                {order.shipping.email}
                              </p>
                              {order.shippedAt && (
                                <p>
                                  <span className="font-semibold text-slate-800">Shipped:</span>{" "}
                                  {new Date(order.shippedAt).toLocaleDateString()}
                                </p>
                              )}
                              {order.deliveredAt && (
                                <p>
                                  <span className="font-semibold text-slate-800">Delivered:</span>{" "}
                                  {new Date(order.deliveredAt).toLocaleDateString()}
                                </p>
                              )}
                              <p className="sm:col-span-2">
                                <span className="font-semibold text-slate-800">Deliver to:</span>{" "}
                                {order.shipping.recipient}, {order.shipping.address},{" "}
                                {order.shipping.city} {order.shipping.postalCode}
                              </p>
                            </div>
                            <div
                              className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5"
                              role="list"
                              aria-label="Demo shipment progress"
                            >
                              {demoOrderStages.map((stage, index) => (
                                <div
                                  key={stage}
                                  role="listitem"
                                  className={`rounded-lg px-3 py-2 text-center text-xs font-semibold ${
                                    index <= stageIndex
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {stage}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                      <Icon name="bag" className="h-7 w-7" />
                    </span>
                    <h3 className="mt-4 text-xl font-bold">No orders yet</h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                      Win an auction and complete demo checkout to see the seller’s shipping updates
                      here.
                    </p>
                    <button
                      onClick={() => setDashTab("Won Auctions")}
                      className={`${primary} mt-6`}
                    >
                      View won auctions
                    </button>
                  </div>
                )}
              </section>
            ) : dashTab === "Sales & Shipping" ? (
              <section className="space-y-5">
                <div className="rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50 via-white to-sky-50 p-6">
                  <h2 className="text-xl font-bold">Sales & shipping</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Orders for auctions you listed appear here after a buyer wins and checks out.
                    Add the carrier and tracking number so the buyer can follow delivery.
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    This demo stores order and shipping details in this browser only.
                  </p>
                </div>
                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                    {error}
                  </p>
                )}
                {sellerOrders.length ? (
                  sellerOrders.map((order) => {
                    const orderProduct = items.find((item) => item.id === order.auctionId);
                    return (
                      <article
                        key={order.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
                              Seller order · {order.status}
                            </p>
                            <h3 className="mt-2 text-xl font-bold">
                              {orderProduct?.title || "Auction item"}
                            </h3>
                          </div>
                          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
                            Winning bid · {money(order.amount)}
                          </p>
                        </div>
                        <div className="mt-5 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2">
                          <p>
                            <span className="font-semibold">Recipient:</span>{" "}
                            {order.shipping.recipient}
                          </p>
                          <p>
                            <span className="font-semibold">Contact:</span> {order.shipping.email}
                          </p>
                          <p className="sm:col-span-2">
                            <span className="font-semibold">Ship to:</span> {order.shipping.address}
                            , {order.shipping.city} {order.shipping.postalCode}
                          </p>
                        </div>
                        {order.status === "Awaiting seller shipment" ? (
                          <form
                            className="mt-5 grid gap-4 rounded-xl border border-violet-100 p-4 md:grid-cols-[1fr_1.5fr_auto]"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const values = new FormData(e.currentTarget);
                              addDemoShipment(
                                order.id,
                                String(values.get("carrier") || ""),
                                String(values.get("trackingNumber") || "").trim(),
                              );
                            }}
                          >
                            <label className="text-sm font-medium">
                              Shipping carrier
                              <select name="carrier" required className={`${field} mt-2`}>
                                <option value="">Select carrier</option>
                                {["UPS", "FedEx", "USPS", "DHL", "Other"].map((carrier) => (
                                  <option key={carrier}>{carrier}</option>
                                ))}
                              </select>
                            </label>
                            <label className="text-sm font-medium">
                              Tracking number
                              <input
                                name="trackingNumber"
                                required
                                className={`${field} mt-2`}
                                placeholder="Enter the shipment tracking number"
                              />
                            </label>
                            <button className={`${primary} self-end`}>Add shipping details</button>
                          </form>
                        ) : (
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                            <p className="text-sm text-emerald-900">
                              <span className="font-semibold">{order.carrier}</span>
                              {" · "}
                              Tracking {order.trackingNumber}
                              {order.shippedAt &&
                                ` · Shipped ${new Date(order.shippedAt).toLocaleDateString()}`}
                            </p>
                            {order.status === "Shipped" ? (
                              <button
                                type="button"
                                onClick={() => markDemoDelivered(order.id)}
                                className={secondary}
                              >
                                Mark delivered
                              </button>
                            ) : (
                              <p className="text-sm font-semibold text-emerald-800">
                                Delivered{" "}
                                {order.deliveredAt &&
                                  `on ${new Date(order.deliveredAt).toLocaleDateString()}`}
                              </p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                      <Icon name="gavel" className="h-7 w-7" />
                    </span>
                    <h3 className="mt-4 text-xl font-bold">No orders to ship yet</h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                      Once a buyer wins and checks out one of your listings, their delivery details
                      will appear here.
                    </p>
                    <button onClick={() => navigate("Sell an Item")} className={`${primary} mt-6`}>
                      Create an auction
                    </button>
                  </div>
                )}
              </section>
            ) : dashTab === "Won Auctions" ? (
              <section className="space-y-6">
                <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500 p-7 text-white shadow-xl shadow-emerald-950/10 md:p-9">
                  <div className="flex flex-wrap items-end justify-between gap-6">
                    <div className="max-w-2xl">
                      <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-50">
                        YOUR TROPHY CASE
                      </p>
                      <h2 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">
                        Auctions you’ve won
                      </h2>
                      <p className="mt-3 text-sm leading-6 text-emerald-50">
                        Completed auctions appear here when your bid is the highest at closing.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <div className="min-w-32 rounded-2xl bg-white/15 p-4 backdrop-blur">
                        <p className="text-xs font-medium text-emerald-50">Won</p>
                        <p className="mt-1 text-2xl font-extrabold">{wonAuctions.length}</p>
                      </div>
                      <div className="min-w-36 rounded-2xl bg-white/15 p-4 backdrop-blur">
                        <p className="text-xs font-medium text-emerald-50">Winning bids</p>
                        <p className="mt-1 text-2xl font-extrabold">{money(wonTotal)}</p>
                      </div>
                    </div>
                  </div>
                </div>
                {wonAuctions.length ? (
                  <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {wonAuctions.map((auction) => {
                      const winningBid = bids[auction.id]?.[0];
                      const demoOrder = buyerOrders.find((order) => order.auctionId === auction.id);
                      return (
                        <article
                          key={auction.id}
                          className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                        >
                          <button
                            onClick={() => open(auction.id)}
                            className="relative block w-full text-left"
                            aria-label={`View won auction ${auction.title}`}
                          >
                            <Photo product={auction} className="h-56 w-full" />
                            <span className="absolute left-4 top-4 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow">
                              YOU WON
                            </span>
                          </button>
                          <div className="p-5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                              {auction.category}
                            </p>
                            <h3 className="mt-2 text-lg font-bold">{auction.title}</h3>
                            <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
                              <div>
                                <p className="text-xs text-slate-500">Winning bid</p>
                                <p className="mt-1 text-xl font-extrabold text-emerald-700">
                                  {money(winningBid?.amount ?? auction.price)}
                                </p>
                              </div>
                              <p className="text-right text-xs text-slate-500">
                                Closed
                                <span className="mt-1 block font-medium text-slate-700">
                                  {new Date(auction.end).toLocaleDateString()}
                                </span>
                              </p>
                            </div>
                            <button
                              disabled={!demoOrder && !auction.sellerId}
                              onClick={() =>
                                demoOrder ? openOrders() : startDemoCheckout(auction.id)
                              }
                              className={`${primary} mt-5 w-full disabled:cursor-not-allowed disabled:opacity-50`}
                            >
                              {demoOrder
                                ? "Track your demo order"
                                : auction.sellerId
                                  ? "Continue to demo checkout"
                                  : "Seller unavailable in demo"}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                      <Icon name="trophy" className="h-7 w-7" />
                    </span>
                    <h3 className="mt-4 text-xl font-bold">Your first win is waiting</h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                      When an auction you bid on closes with you as the highest bidder, it will
                      appear here with its winning price and closing date.
                    </p>
                    <button onClick={() => browse()} className={`${primary} mt-6`}>
                      Explore live auctions
                    </button>
                  </div>
                )}
              </section>
            ) : dashTab === "Bidding History" ? (
              <div className="space-y-3">
                {items.flatMap((p) =>
                  (bids[p.id] || []).map((b, i) => (
                    <button
                      key={`${p.id}-${i}`}
                      onClick={() => open(p.id)}
                      className="flex min-h-16 w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left text-sm"
                    >
                      <span>{p.title}</span>
                      <strong>{money(b.amount)}</strong>
                      <span className="text-slate-600">{new Date(b.time).toLocaleString()}</span>
                    </button>
                  )),
                )}
                {!bidCount && (
                  <p className="py-8 text-sm text-slate-600">
                    No bids yet. Your first great find is waiting.
                  </p>
                )}
              </div>
            ) : (
              (() => {
                const collection = items.filter((p) =>
                  dashTab === "Watchlist"
                    ? watchlist.includes(p.id)
                    : dashTab === "My Auctions"
                      ? p.sellerId === userId
                      : dashTab === "Won Auctions"
                        ? p.end <= now && !!bids[p.id]?.length
                        : !!bids[p.id]?.length && p.end > now,
                );
                return collection.length ? (
                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                    {collection.map((p) => (
                      <Card key={p.id} item={p} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                    <Icon name="bag" className="mx-auto mb-4 h-9 w-9 text-blue-600" />
                    <h3 className="text-lg font-semibold">Your next chapter starts here.</h3>
                    <p className="mb-5 mt-2 text-sm text-slate-600">
                      No items here yet. Explore the collection and find your favorite.
                    </p>
                    <button onClick={() => browse()} className={primary}>
                      Explore Auctions
                    </button>
                  </div>
                );
              })()
            )}
          </main>
        )}
        {page === "Admin Dashboard" && (
          <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
            <SectionHeading
              eyebrow="DEMO MANAGEMENT CONSOLE"
              title="Platform overview"
              description="Local sample analytics. This is a UI demonstration, not a protected administrator system."
            />
            <div className="my-8 grid gap-4 md:grid-cols-4">
              {[
                ["Local profiles", user ? 1 : 0],
                ["Active auctions", live.length],
                ["Completed auctions", items.filter((p) => p.end <= now).length],
                ["Bids placed", bidCount],
              ].map(([t, n]) => (
                <div
                  key={t}
                  className="rounded-2xl border border-white/80 bg-white/90 p-6 shadow-lg shadow-indigo-950/5"
                >
                  <p className="text-sm text-slate-600">{t}</p>
                  <p className="mt-3 text-3xl font-extrabold text-violet-700">{n}</p>
                </div>
              ))}
            </div>
            <div className="mb-8 grid gap-5 xl:grid-cols-2">
              <section className="rounded-2xl border border-white/80 bg-white/90 p-6 shadow-lg shadow-indigo-950/5">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600">
                    INVENTORY
                  </p>
                  <h2 className="mt-2 text-xl font-bold">Category distribution</h2>
                  <p className="mt-1 text-sm text-slate-500">Listings across the collection</p>
                </div>
                <div className="flex flex-col items-center gap-7 sm:flex-row">
                  <div className="relative h-40 w-40 shrink-0">
                    <svg
                      viewBox="0 0 120 120"
                      className="h-full w-full -rotate-90"
                      role="img"
                      aria-label="Auction category distribution chart"
                    >
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke="#eef2ff"
                        strokeWidth="16"
                      />
                      {
                        categoryStats.reduce(
                          (segments, stat, index) => {
                            const circumference = 2 * Math.PI * 46;
                            const length = items.length
                              ? (stat.count / items.length) * circumference
                              : 0;
                            segments.elements.push(
                              <circle
                                key={stat.name}
                                cx="60"
                                cy="60"
                                r="46"
                                fill="none"
                                stroke={categoryColors[index % categoryColors.length]}
                                strokeWidth="16"
                                strokeDasharray={`${length} ${circumference - length}`}
                                strokeDashoffset={-segments.offset}
                              />,
                            );
                            segments.offset += length;
                            return segments;
                          },
                          { offset: 0, elements: [] as ReactNode[] },
                        ).elements
                      }
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-extrabold">{items.length}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        listings
                      </span>
                    </div>
                  </div>
                  <div className="grid w-full grid-cols-2 gap-x-4 gap-y-3">
                    {categoryStats.map((stat, index) => (
                      <div key={stat.name} className="flex min-w-0 items-center gap-2 text-xs">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: categoryColors[index % categoryColors.length] }}
                        />
                        <span className="truncate text-slate-600">{stat.name}</span>
                        <span className="ml-auto font-bold text-slate-900">{stat.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              <section className="rounded-2xl border border-white/80 bg-white/90 p-6 shadow-lg shadow-indigo-950/5">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-sky-600">
                    ACTIVITY
                  </p>
                  <h2 className="mt-2 text-xl font-bold">Auction status</h2>
                  <p className="mt-1 text-sm text-slate-500">Current status of all listings</p>
                </div>
                <div className="flex h-44 items-end justify-around gap-5 border-b border-slate-100 px-5">
                  {auctionStatusStats.map((stat, index) => {
                    const color = ["bg-violet-500", "bg-amber-400", "bg-sky-500"][index];
                    const height = Math.max(
                      8,
                      (stat.count / Math.max(1, ...auctionStatusStats.map((item) => item.count))) *
                        100,
                    );
                    return (
                      <div
                        key={stat.name}
                        className="flex h-full flex-1 flex-col items-center justify-end"
                      >
                        <span className="mb-2 text-sm font-bold text-slate-700">{stat.count}</span>
                        <div
                          className={`w-full max-w-16 rounded-t-xl ${color}`}
                          style={{ height: `${height}%` }}
                          role="img"
                          aria-label={`${stat.count} ${stat.name.toLowerCase()} auctions`}
                        />
                        <span className="py-2 text-xs font-medium text-slate-500">{stat.name}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
            <div className="mb-6 flex flex-wrap gap-3" role="tablist">
              {[
                "Auction management",
                "User management",
                "Bidding activity",
                "Reports & analytics",
              ].map((t) => (
                <button
                  role="tab"
                  aria-selected={adminTab === t}
                  key={t}
                  onClick={() => setAdminTab(t)}
                  className={adminTab === t ? primary : secondary}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              {adminTab === "User management" ? (
                <p className="text-sm">
                  {user ? `${user} · Local demo profile · Active` : "No local profile created."} No
                  real user directory is connected.
                </p>
              ) : adminTab === "Bidding activity" ? (
                <div className="space-y-3">
                  {Object.entries(bids).flatMap(([id, bs]) =>
                    bs.map((b, i) => (
                      <p className="border-b border-slate-100 py-3 text-sm" key={`${id}-${i}`}>
                        {b.bidder} · Lot #{id} · {money(b.amount)} ·{" "}
                        {new Date(b.time).toLocaleString()}
                      </p>
                    )),
                  )}
                  {!bidCount && (
                    <p className="text-sm text-slate-600">
                      No bidding activity in this browser yet.
                    </p>
                  )}
                </div>
              ) : adminTab === "Reports & analytics" ? (
                <div>
                  <h3 className="font-semibold">Auction distribution</h3>
                  {categories.slice(1).map((c) => (
                    <div
                      key={c}
                      className="mt-5 grid grid-cols-[160px_1fr_32px] items-center gap-3 text-sm"
                    >
                      <span>{c}</span>
                      <div className="h-3 rounded-full bg-slate-100">
                        <div
                          style={{
                            width: `${(items.filter((p) => p.category === c).length / items.length) * 100}%`,
                          }}
                          className="h-3 rounded-full bg-blue-600"
                        />
                      </div>
                      <span>{items.filter((p) => p.category === c).length}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead>
                      <tr>
                        {["Auction", "Highest bid", "Highest bidder ID", "Status", "Action"].map(
                          (t) => (
                            <th className="pb-4" key={t}>
                              {t}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((p) => {
                        const highestBid = bids[p.id]?.[0];
                        return (
                          <tr className="border-t border-slate-100" key={p.id}>
                            <td className="py-4">{p.title}</td>
                            <td>{money(current(p))}</td>
                            <td className="font-medium text-slate-700">
                              {highestBid
                                ? highestBid.bidder.replace(/ \(You\)$/, "")
                                : "No bids yet"}
                            </td>
                            <td>{p.end <= now ? "Ended" : p.status}</td>
                            <td>
                              <button onClick={() => open(p.id)} className="min-h-11 text-blue-600">
                                Review →
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>
        )}
        {["Categories", "About Us"].includes(page) && (
          <main className="mx-auto min-h-[550px] max-w-7xl px-6 py-16 lg:px-10">
            {page === "About Us" ? (
              <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-700 via-violet-600 to-fuchsia-500 p-8 text-white shadow-xl shadow-violet-900/15 md:p-12">
                <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full border-[38px] border-white/10" />
                <div className="absolute -bottom-36 right-[35%] h-72 w-72 rounded-full bg-cyan-300/15 blur-2xl" />
                <div className="relative max-w-3xl">
                  <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-200">
                    OUR STORY · AUCTIONX
                  </p>
                  <h1 className="mt-4 text-4xl font-extrabold tracking-tight md:text-5xl">
                    Great finds deserve a fair chance.
                  </h1>
                  <p className="mt-5 max-w-2xl text-sm leading-7 text-indigo-100 md:text-base">
                    AuctionX is a university project exploring a brighter, more transparent way to
                    discover unique pieces, compete in real time, and bid with confidence.
                  </p>
                </div>
              </section>
            ) : (
              <SectionHeading
                eyebrow="WELCOME TO AUCTIONX"
                title="A world of extraordinary."
                description="Discover something worth bidding for in every collection."
              />
            )}
            {page === "Categories" ? (
              <div className="mt-10 grid gap-5 md:grid-cols-3">
                {categories.slice(1).map((c) => (
                  <button
                    key={c}
                    onClick={() => browse(c)}
                    className="rounded-xl border border-slate-200 bg-white p-8 text-left hover:border-blue-400"
                  >
                    <Icon
                      name={categoryIcons[c] || "gavel"}
                      className="mb-5 h-8 w-8 text-blue-600"
                    />
                    <h2 className="text-xl font-semibold">{c}</h2>
                    <p className="mt-2 text-sm text-slate-600">
                      {items.filter((item) => item.category === c).length} curated finds · explore →
                    </p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-8 space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: "Curated listings",
                      value: items.length,
                      icon: "bag",
                      color: "from-violet-600 to-indigo-500",
                    },
                    {
                      label: "Categories",
                      value: categories.length - 1,
                      icon: "art",
                      color: "from-sky-500 to-blue-600",
                    },
                    {
                      label: "Live right now",
                      value: live.length,
                      icon: "bolt",
                      color: "from-emerald-500 to-teal-500",
                    },
                    {
                      label: "Community bids",
                      value: bidCount,
                      icon: "chart",
                      color: "from-fuchsia-500 to-pink-600",
                    },
                  ].map(({ label, value, icon, color }) => (
                    <div
                      key={label}
                      className={`rounded-2xl bg-gradient-to-br ${color} p-5 text-white shadow-lg shadow-indigo-950/10`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-white/85">{label}</span>
                        <Icon name={icon} className="text-white/80" />
                      </div>
                      <p className="mt-4 text-3xl font-extrabold">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="grid gap-5 xl:grid-cols-2">
                  <section className="rounded-2xl border border-white/80 bg-white/90 p-6 shadow-lg shadow-indigo-950/5">
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600">
                      THE COLLECTION
                    </p>
                    <h2 className="mt-2 text-xl font-bold">Finds across every category</h2>
                    <div className="mt-6 space-y-4">
                      {categoryStats.map((stat, index) => (
                        <div key={stat.name}>
                          <div className="mb-1.5 flex justify-between text-sm">
                            <span className="font-medium text-slate-700">{stat.name}</span>
                            <span className="font-bold text-slate-900">{stat.count}</span>
                          </div>
                          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${(stat.count / Math.max(1, ...categoryStats.map((item) => item.count))) * 100}%`,
                                backgroundColor: categoryColors[index % categoryColors.length],
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="rounded-2xl border border-white/80 bg-white/90 p-6 shadow-lg shadow-indigo-950/5">
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-sky-600">
                      LIVE MARKET
                    </p>
                    <h2 className="mt-2 text-xl font-bold">Auctions at a glance</h2>
                    <div className="mt-6 flex h-48 items-end justify-around gap-5 rounded-xl bg-gradient-to-b from-indigo-50/70 to-white px-5">
                      {auctionStatusStats.map((stat, index) => (
                        <div
                          key={stat.name}
                          className="flex h-full flex-1 flex-col items-center justify-end"
                        >
                          <span className="mb-2 text-sm font-bold text-slate-700">
                            {stat.count}
                          </span>
                          <div
                            className={`w-full max-w-16 rounded-t-xl ${["bg-violet-500", "bg-amber-400", "bg-sky-500"][index]}`}
                            style={{
                              height: `${Math.max(8, (stat.count / Math.max(1, ...auctionStatusStats.map((item) => item.count))) * 100)}%`,
                            }}
                            role="img"
                            aria-label={`${stat.count} ${stat.name.toLowerCase()} auctions`}
                          />
                          <span className="py-2 text-xs font-medium text-slate-500">
                            {stat.name}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-6 text-slate-600">
                      Clear auction statuses and visible bidding activity help make every listing
                      easier to follow.
                    </p>
                  </section>
                </div>
                <section className="grid gap-4 rounded-2xl bg-gradient-to-r from-amber-100 via-rose-100 to-violet-100 p-6 md:grid-cols-3">
                  {[
                    ["Transparent", "See bid history and current auction status."],
                    ["Fair", "Anti-sniping gives bidders time to respond."],
                    ["Curated", "Explore ten sample listings in every category."],
                  ].map(([title, text]) => (
                    <div key={title} className="rounded-xl bg-white/70 p-5">
                      <h3 className="font-bold text-violet-800">{title}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
                    </div>
                  ))}
                </section>
              </div>
            )}
          </main>
        )}
        {page !== "Authentication" && (
          <>
            <section className="border-y border-slate-200 bg-violet-100/70">
              <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center lg:px-10">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    Something extraordinary is waiting for you.
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Your next great find is just a bid away.
                  </p>
                </div>
                <button
                  onClick={() => browse()}
                  className={`${primary} flex shrink-0 items-center gap-3`}
                >
                  Find Your Next Win
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </div>
            </section>
            <footer className="bg-white">
              <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 md:grid-cols-[2fr_1fr_1fr_1fr] lg:px-10">
                <div>
                  <button
                    onClick={() => navigate("Home")}
                    className="min-h-11 text-2xl font-extrabold tracking-tight"
                  >
                    Auction<span className="text-blue-600">X</span>
                  </button>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">
                    Extraordinary items. Transparent auctions.
                    <br />A fair chance to win something you love.
                  </p>
                  <p className="mt-4 flex items-center gap-2 text-xs text-slate-600">
                    <Icon name="shield" className="h-4 w-4 text-blue-600" />
                    Built on trust. Powered by possibility.
                  </p>
                </div>
                {[
                  ["Discover", "Explore Auctions", "Categories"],
                  ["Your AuctionX", "Dashboard", "Sell an Item", "Authentication"],
                  ["About AuctionX", "About Us", "Admin Dashboard"],
                ].map(([heading, ...links]) => (
                  <div key={heading}>
                    <h3 className="mb-3 text-sm font-semibold">{heading}</h3>
                    {links.map((link) => (
                      <button
                        key={link}
                        onClick={() => navigate(link)}
                        className="block min-h-11 text-sm text-slate-600 hover:text-blue-600"
                      >
                        {link === "Authentication" ? "Log In / Sign Up" : link}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 border-t border-slate-200 px-6 py-6 text-xs text-slate-600 lg:px-10">
                <p>© {new Date().getFullYear()} AuctionX. All rights reserved.</p>
                <p>University project demo · Browser-local data · No real transactions</p>
                <p className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
                  Demo ready to explore
                </p>
              </div>
            </footer>
          </>
        )}
      </div>
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-lg -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-600 bg-[#101828] p-5 text-sm leading-6 text-white shadow-xl"
        >
          <Icon name="check" className="text-[#f5b544]" />
          {toast}
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
            className="ml-auto min-h-11 min-w-11 text-xl"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
export default App;
