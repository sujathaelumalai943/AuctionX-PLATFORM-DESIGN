import { useEffect, useRef, useState, type FormEvent } from 'react';
import { acceptInvite, AuthError, getUser, handleAuthCallback, login, logout, MissingIdentityError, onAuthChange, requestPasswordRecovery, signup, updateUser, type User } from '@netlify/identity';
import { api } from './api';

type Product = { id: number; title: string; category: string; price: number; bidders: number; image: string; end: number; start?: number; status: string; description?: string; increment?: number };
type Bid = { amount: number; time: string; bidder: string };
const initialTime = Date.now();
const products: Product[] = [
  { id: 1, title: 'Rolex Submariner Date', category: 'Watches', price: 8450, bidders: 24, image: 'photo-1547996160-81dfa63595aa', end: initialTime + 8235000, status: 'Live' },
  { id: 2, title: 'Leica Q2 Digital Camera', category: 'Electronics', price: 2850, bidders: 18, image: 'photo-1516035069371-29a1b244cc32', end: initialTime + 14542000, status: 'Live' },
  { id: 3, title: 'Air Jordan 1 Retro High OG', category: 'Fashion', price: 420, bidders: 32, image: 'photo-1600185365483-26d7a4cc7519', end: initialTime + 3720000, status: 'Live' },
  { id: 4, title: 'Mid-Century Lounge Chair', category: 'Home & Living', price: 1250, bidders: 12, image: 'photo-1567538096630-e0c55bd6374c', end: initialTime + 23250000, status: 'Live' },
  { id: 5, title: 'Abstract Canvas No. 08', category: 'Art & Collectibles', price: 680, bidders: 9, image: 'photo-1541961017774-22349e4a1262', end: initialTime + 86400000, status: 'Upcoming' },
  { id: 6, title: 'Marshall Stanmore Speaker', category: 'Electronics', price: 240, bidders: 16, image: 'photo-1608043152269-423dbba4e7e1', end: initialTime - 1000, status: 'Ended' },
];
const categories = ['All Categories', 'Watches', 'Electronics', 'Fashion', 'Art & Collectibles', 'Home & Living', 'Vehicles'];
const money = (n: number) => '$' + n.toLocaleString('en-US');
function saved<T,>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } }
function Icon({ name, className = '' }: { name: string; className?: string }) {
  const paths: Record<string, string> = {
    arrow: 'M5 12h14m-6-6 6 6-6 6', search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-9.6a5.5 5.5 0 0 0 0-7.8Z',
    clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M13 3a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    shield: 'm12 3 9 4v5c0 5-9 10-9 10S3 17 3 12V7l9-4Zm-4 9 3 3 5-6',
    bolt: 'm13 2-9 12h7l-1 8 10-13h-7l0-7Z', check: 'm5 12 4 4L19 6',
    watch: 'M8 6V2h8v4M8 18v4h8v-4M12 8v4l2 2M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
    monitor: 'M3 3h18v13H3zM8 21h8m-4-5v5', bag: 'M5 7h14l2 15H3L5 7Zm3 0V5a4 4 0 0 1 8 0v2',
    art: 'M3 3h18v18H3zM7 16l4-5 3 3 3-4 4 6M7 7h.01', home: 'm3 10 9-8 9 8v12h-7v-7h-4v7H3V10',
    car: 'm5 6-3 9v5h3v-3h14v3h3v-5l-3-9H5Zm-2 6h18M6 15h.01M18 15h.01',
    gavel: 'm14 3 7 7-4 4-7-7 4-4ZM3 20l10-10M2 22h10', menu: 'M3 6h18M3 12h18M3 18h18',
  };
  return <svg className={`w-5 h-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.gavel} /></svg>;
}
function Photo({ product, className = '' }: { product: Product; className?: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className={`flex items-center justify-center bg-slate-100 ${className}`}><svg viewBox="0 0 120 90" role="img" aria-label={product.title} className="h-32 w-40"><rect x="30" y="15" width="60" height="60" rx="12" fill="#e2e8f0" /><path d="m45 56 12-16 8 10 8-6 10 14" fill="none" stroke="#64748b" strokeWidth="3" /><circle cx="47" cy="32" r="5" fill="#64748b" /></svg></div> : <img onError={() => setFailed(true)} className={`object-cover ${className}`} src={(product.image.startsWith('/') || product.image.startsWith('data:')) ? product.image : `https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=800&q=85`} alt={product.title} />;
}
function remaining(end: number, now: number) {
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`;
}
function auctionStatus(product: Product, now: number) {
  if (product.end <= now) return 'Ended';
  if (product.start !== undefined) return product.start > now ? 'Upcoming' : 'Live';
  return product.status;
}
const primary = 'min-h-11 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2';
const secondary = 'min-h-11 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500';
const field = 'min-h-12 w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500';
type AuthMode = 'Login' | 'Sign Up' | 'Forgot Password' | 'Reset Password' | 'Accept Invite';
type AccountLink = { type: 'recovery'; userId: string } | { type: 'invite'; token: string };
const authCopy = {
  Login: ['Welcome back.', 'Log in to your AuctionX account.', 'Log in'],
  'Sign Up': ['Join AuctionX.', 'Create an AuctionX account with your email address.', 'Create account'],
  'Forgot Password': ['Forgot password?', 'Enter your email address to request a reset link.', 'Send reset link'],
  'Reset Password': ['Choose a new password.', 'Set a new password for your AuctionX account.', 'Update password'],
  'Accept Invite': ['Accept your invitation.', 'Set a password to finish creating your account.', 'Accept invitation'],
} satisfies Record<AuthMode, [string, string, string]>;

function accountErrorStatus(cause: unknown) {
  if (!(cause instanceof AuthError)) return undefined;
  const source: unknown = cause.cause;
  return cause.status ?? (source && typeof source === 'object' && 'status' in source ? source.status : undefined);
}

function accountError(cause: unknown, mode?: AuthMode) {
  if (cause instanceof MissingIdentityError) return 'AuctionX accounts are not available on this deployment yet.';
  const status = accountErrorStatus(cause);
  if (status === 429) return 'Too many requests. Please wait a few minutes and try again.';
  if (mode === 'Login' && (status === 400 || status === 401)) return 'Check your email and password. If you just signed up, confirm your email first.';
  if (mode === 'Sign Up' && status === 403) return 'Public signup is not available right now.';
  if (mode === 'Sign Up' && status === 422) return 'Could not create an account. Check your email and password, or log in if you already have an account.';
  return 'Could not complete the account request. Please try again.';
}

function App() {
  const [page, setPage] = useState('Home');
  const [items, setItems] = useState<Product[]>(() => saved('ax-products', products));
  const [watchlist, setWatchlist] = useState<number[]>([]);
  const [bids, setBids] = useState<Record<number, Bid[]>>(() => saved('ax-bids', {}));
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [status, setStatus] = useState('Live');
  const [sort, setSort] = useState('Ending soon');
  const [maxPrice, setMaxPrice] = useState('');
  const [toast, setToast] = useState('');
  const [bidAmount, setBidAmount] = useState('');
  const [error, setError] = useState('');
  const [auth, setAuth] = useState<AuthMode>('Login');
  const [account, setAccount] = useState<User | null>(null);
  const [accountLink, setAccountLink] = useState<AccountLink | null>(null);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [accountPending, setAccountPending] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const startupCallback = useRef<ReturnType<typeof handleAuthCallback> | undefined>(undefined);
  const user = account ? account.name || 'collector' : '';
  const [dashTab, setDashTab] = useState('My Active Bids');
  const [menu, setMenu] = useState(false);
  const [gallery, setGallery] = useState(0);
  const [adminTab, setAdminTab] = useState('Auction management');
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { api<{auctions:Product[];bids:Record<number,Bid[]>}>('/state').then(data => { if (data.auctions.length) setItems(data.auctions); setBids(data.bids); }).catch(() => {}); }, []);
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthChange(event => {
      if (event !== 'logout') return;
      setAccount(null);
      setWatchlist([]);
      setPage(currentPage => currentPage === 'Dashboard' || currentPage === 'Sell an Item' ? 'Home' : currentPage);
    });
    startupCallback.current ??= handleAuthCallback();
    startupCallback.current.then(async result => {
      if (!active) return;
      if (result?.type === 'recovery' && result.user) {
        setAccountLink({ type: 'recovery', userId: result.user.id });
        setAuth('Reset Password');
        setPage('Authentication');
      } else if (result?.type === 'invite' && result.token) {
        setAccountLink({ type: 'invite', token: result.token });
        setAuth('Accept Invite');
        setPage('Authentication');
      } else if (result?.user) {
        setAccount(result.user);
        setPage('Dashboard');
        if (result.type === 'confirmation') setToast('Email confirmed. Welcome to AuctionX.');
      } else {
        const currentAccount = await getUser();
        if (active) setAccount(currentAccount);
      }
    }).catch(() => {
      if (!active) return;
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
      setError('This account link could not be verified. Log in or request a new password reset link.');
      setMenu(false);
      setPage('Authentication');
    }).finally(() => {
      if (!active) return;
      startupCallback.current = undefined;
      setAuthInitializing(false);
    });
    return () => { active = false; unsubscribe(); };
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 5000); return () => clearTimeout(t); } }, [toast]);
  const navigate = (to: string) => {
    if (accountLink || accountPending) return;
    if (!account && (to === 'Dashboard' || to === 'Sell an Item')) {
      to = 'Authentication';
      setAuth('Login');
    }
    setPage(to);
    setMenu(false);
    setError('');
    setAuthNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openAuth = (mode: AuthMode) => {
    if (accountLink || accountPending) return;
    setAuth(mode);
    navigate('Authentication');
  };
  const completeSignIn = (nextAccount: User, notice: string) => {
    setAccount(nextAccount);
    setAccountLink(null);
    setAuth('Login');
    setDashTab('My Active Bids');
    setPage('Dashboard');
    setMenu(false);
    setToast(notice);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (authInitializing || accountPending) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    setAccountPending(true);
    setError('');
    setAuthNotice('');
    try {
      if (auth === 'Forgot Password') {
        try { await requestPasswordRecovery(email); }
        catch (cause) { if (accountErrorStatus(cause) !== 404) throw cause; }
        setAuth('Login');
        setAuthNotice('If an account matches that email, we sent a password reset link.');
      } else if (auth === 'Reset Password' && accountLink?.type === 'recovery') {
        const currentAccount = await getUser();
        if (currentAccount?.id !== accountLink.userId) {
          setAccountLink(null);
          setAuth('Forgot Password');
          setError('Your reset session expired. Request a new link.');
          return;
        }
        completeSignIn(await updateUser({ password }), 'Password updated. You’re logged in.');
      } else if (auth === 'Accept Invite' && accountLink?.type === 'invite') {
        completeSignIn(await acceptInvite(accountLink.token, password), 'Welcome to AuctionX.');
      } else if (auth === 'Sign Up') {
        const name = String(form.get('name') ?? '').trim();
        if (!name) { setError('Enter your name.'); return; }
        const nextAccount = await signup(email, password, { full_name: name });
        if (nextAccount.confirmedAt) {
          completeSignIn(nextAccount, 'Account created. Welcome to AuctionX.');
        } else {
          setAuth('Login');
          setAuthNotice('Check your email and use the confirmation link to finish signing up.');
        }
      } else if (auth === 'Login') {
        completeSignIn(await login(email, password), 'Welcome back.');
      }
    } catch (cause) {
      setError(accountError(cause, auth));
    } finally {
      setAccountPending(false);
    }
  };
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (accountPending) return;
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (!name) { setError('Enter a display name.'); return; }
    setAccountPending(true);
    setError('');
    try {
      setAccount(await updateUser({ data: { full_name: name } }));
      setToast('Profile saved.');
    } catch (cause) {
      setError(accountError(cause));
    } finally {
      setAccountPending(false);
    }
  };
  const signOut = async () => {
    if (accountPending) return;
    setAccountPending(true);
    setError('');
    try {
      if (account || accountLink?.type === 'recovery') await logout();
      setAccount(null);
      setAccountLink(null);
      setWatchlist([]);
      setAuth('Login');
      setPage('Home');
    } catch (cause) {
      setError(accountError(cause));
    } finally {
      setAccountPending(false);
    }
  };
  const open = (id: number) => { setSelected(id); setBidAmount(''); setGallery(0); navigate('Details'); };
  const toggleWatch = async (id: number) => { try { const r = await api<{watchlist:number[]}>(`/watchlist/${id}`, { method:'PUT' }); setWatchlist(r.watchlist); } catch(e) { setToast(e instanceof Error ? e.message : 'Sign in to save your watchlist.'); } };
  const product = items.find(p => p.id === selected) || items[0];
  const current = (p: Product) => bids[p.id]?.[0]?.amount ?? p.price;
  const live = items.filter(p => auctionStatus(p, now) === 'Live');
  const history = bids[product.id] || [];
  const bidCount = Object.values(bids).reduce((n, b) => n + b.length, 0);
  const browse = (cat = 'All Categories') => { setCategory(cat); navigate('Explore Auctions'); };
  const placeBid = () => {
    const amount = Number(bidAmount);
    if (auctionStatus(product, now) !== 'Live') { setError(auctionStatus(product, now) === 'Upcoming' ? 'This auction has not started yet.' : 'This auction has ended.'); return; }
    if (!amount || amount < current(product) + (product.increment || 50)) { setError(`Enter at least ${money(current(product) + (product.increment || 50))}.`); return; }
    api<{bid:Bid;extended:boolean;auction:Product}>(`/auctions/${product.id}/bids`, { method:'POST', body:JSON.stringify({amount}) }).then(r => { setBids(v => ({...v,[product.id]:[r.bid,...(v[product.id]||[])]})); if(r.extended)setItems(v=>v.map(p=>p.id===product.id?r.auction:p)); setToast(r.extended?'Anti-sniping activated: 30 seconds added to the timer.':'Bid placed! You are the highest bidder.'); setError(''); setBidAmount(''); }).catch(e=>setError(e.message));
  };
  function Card({ item }: { item: Product }) {
    return <article className="group min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:-translate-y-1 hover:shadow-lg">
      <div className="relative bg-slate-100"><button className="block w-full text-left" onClick={() => open(item.id)} aria-label={`View ${item.title}`}><Photo product={item} className="h-56 w-full" /></button>
        <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold"><span className={`h-1.5 w-1.5 rounded-full ${auctionStatus(item, now) === 'Live' ? 'bg-green-600' : 'bg-slate-500'}`} />{auctionStatus(item, now)}</span>
        <button aria-label={`Watch ${item.title}`} aria-pressed={watchlist.includes(item.id)} onClick={() => toggleWatch(item.id)} className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 focus-visible:ring-2 focus-visible:ring-blue-500 ${watchlist.includes(item.id) ? 'text-blue-600' : 'text-slate-600'}`}><Icon name="heart" /></button>
        <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md bg-[#101828] px-2.5 py-1.5 text-xs font-medium text-white"><Icon name="clock" className="h-3.5 w-3.5" />{remaining(item.end, now)}</span>
      </div><div className="p-4"><p className="mb-2 text-xs text-slate-600">{item.category}</p><button className="text-left text-base font-semibold hover:text-blue-600" onClick={() => open(item.id)}>{item.title}</button><div className="mt-4 flex items-end justify-between"><div><p className="mb-1 text-xs text-slate-600">Current bid</p><p className="text-xl font-bold">{money(current(item))}</p></div><span className="flex items-center gap-1 text-xs text-slate-600"><Icon name="users" className="h-3.5 w-3.5" />{item.bidders + (bids[item.id] ? 1 : 0)} bidders</span></div><button onClick={() => open(item.id)} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-50 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white focus-visible:ring-2 focus-visible:ring-blue-500">{auctionStatus(item, now) === 'Live' ? 'Bid Now' : 'View Auction'}<Icon name="arrow" className="h-4 w-4" /></button></div>
    </article>;
  }
  const SectionHeading = ({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) => <div>{eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-[.17em] text-blue-600">{eyebrow}</p>}<h2 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>{description && <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>}</div>;
  return <div className="min-h-screen overflow-x-hidden bg-[#f8fafc] font-sans text-[#101828]">
    <div className="flex min-h-8 items-center justify-center bg-[#101828] px-4 py-2 text-center text-xs text-slate-200">Extraordinary finds. Fair competition. <span className="ml-2 text-[#f5b544]">Your next great win starts here.</span></div>
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex h-21 max-w-7xl items-center justify-between gap-6 px-6 lg:px-10">
      <button onClick={() => navigate('Home')} className="flex min-h-11 items-center gap-2 text-2xl font-extrabold tracking-tight" aria-label="AuctionX home"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white"><Icon name="gavel" /></span>Auction<span className="-ml-2 text-blue-600">X</span></button>
      <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">{['Home', 'Explore Auctions', 'Categories', 'How It Works', 'About Us'].map(n => <button key={n} onClick={() => navigate(n)} className={`min-h-11 text-sm font-medium ${page === n ? 'text-blue-600' : 'text-slate-600 hover:text-blue-600'}`}>{n}</button>)}</nav>
      <div className="hidden items-center gap-3 md:flex"><button className="min-h-11 px-3 text-sm font-semibold" onClick={() => account ? navigate('Dashboard') : openAuth('Login')}>{account ? 'My Dashboard' : 'Log In'}</button><button className={primary} onClick={() => account ? navigate('Sell an Item') : openAuth('Sign Up')}>{account ? 'Sell an Item' : 'Sign Up'}<span className="ml-2">↗</span></button></div>
      <button aria-label="Toggle menu" aria-expanded={menu} onClick={() => setMenu(!menu)} className="flex h-11 w-11 items-center justify-center lg:hidden"><Icon name="menu" /></button>
    </div>{menu && <nav className="grid gap-1 border-t p-4 lg:hidden" aria-label="Mobile navigation">{['Home', 'Explore Auctions', 'Categories', 'How It Works', 'About Us', ...(account ? ['Dashboard', 'Sell an Item'] : [])].map(n => <button className="min-h-11 text-left text-sm" key={n} onClick={() => navigate(n)}>{n}</button>)}{!account && <><button className="min-h-11 text-left text-sm" onClick={() => openAuth('Login')}>Log In</button><button className="min-h-11 text-left text-sm" onClick={() => openAuth('Sign Up')}>Sign Up</button></>}</nav>}</header>
    {page === 'Home' && <>
      <section className="relative overflow-hidden bg-white"><div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-[1fr_1fr] lg:px-10 lg:py-17">
        <div className="relative z-10"><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" />THE NEXT GENERATION OF AUCTIONS</div><h1 className="text-5xl font-bold leading-[1.12] tracking-[-.055em] md:text-6xl lg:text-[68px]">Bid Smart.<br /><span className="text-blue-600">Win Big.</span></h1><p className="mt-6 max-w-md text-base leading-7 text-slate-600">Discover extraordinary items. Compete in real time.<br className="hidden md:block" /> Experience fair, transparent auctions where every<br className="hidden xl:block" /> bid brings you closer to something exceptional.</p>
          <div className="mt-8 flex flex-wrap gap-3"><button className={`${primary} flex items-center gap-3 px-6`} onClick={() => browse()}>Explore Auctions<Icon name="arrow" className="h-4 w-4" /></button><button className={`${secondary} px-6`} onClick={() => navigate('Sell an Item')}>Start Selling</button></div>
          <div className="mt-9 flex flex-wrap items-center gap-5 text-xs text-slate-600"><span className="flex items-center gap-1.5"><Icon name="shield" className="h-4 w-4 text-blue-600" />Secure bidding</span><span className="flex items-center gap-1.5"><Icon name="bolt" className="h-4 w-4 text-blue-600" />Real-time updates</span><span className="flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-blue-600" />No last-second surprises</span></div>
        </div>
        <div className="relative pb-6 pl-0 lg:pl-4"><div className="relative overflow-hidden rounded-2xl bg-[#0c1520]"><Photo product={{ ...products[0], image: '/images/hero-watch.jpg' }} className="h-[390px] w-full md:h-[430px]" /><div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/20 bg-[#182333] px-3 py-2 text-xs font-semibold text-white"><span className="h-1.5 w-1.5 rounded-full bg-[#f5b544]" />THE COLLECTOR'S EDIT</div><div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#080e19] to-transparent px-6 pb-6 pt-14 text-white"><p className="text-xs tracking-wider text-slate-300">TIMELESS CRAFTSMANSHIP</p><p className="mt-2 text-xl font-semibold">An icon. A new chapter.</p><div className="mt-3 flex items-center justify-between"><span className="text-sm text-slate-300">Exceptional watches, extraordinary value.</span><button onClick={() => open(1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900" aria-label="Explore featured watch"><Icon name="arrow" /></button></div></div></div>
          <div className="absolute -bottom-1 left-4 flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-5 py-3 shadow-lg lg:-left-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-green-700"><Icon name="shield" /></span><div><p className="text-sm font-semibold">A fair chance. Every time.</p><p className="mt-0.5 text-xs text-slate-600">Powered by anti-sniping protection</p></div></div>
        </div>
      </div></section>
      <section className="border-y border-slate-200 bg-white"><div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-7 md:grid-cols-4 lg:px-10">{[[`${live.length}`, 'Live auctions', 'gavel'], [String(items.reduce((n, p) => n + p.bidders, 0)), 'Auction participants', 'users'], [`${items.length}`, 'Curated discoveries', 'bag'], ['100%', 'Transparent bidding', 'shield']].map(([value, label, icon]) => <div key={label} className="flex items-center justify-center gap-3 md:border-r md:border-slate-100 md:last:border-0"><Icon name={icon} className="h-7 w-7 text-blue-600" /><div><p className="text-2xl font-bold">{value}</p><p className="mt-0.5 text-xs text-slate-600">{label}</p></div></div>)}</div></section>
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-10"><div className="mb-7 flex flex-wrap items-end justify-between gap-4"><SectionHeading eyebrow="DISCOVER YOUR NEXT GREAT FIND" title="Featured live auctions" description="Extraordinary items. Open for bidding. Make your move." /><button onClick={() => browse()} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-600">View all auctions<Icon name="arrow" className="h-4 w-4" /></button></div><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">{live.slice(0, 4).map(p => <Card item={p} key={p.id} />)}</div></section>
      <section className="mx-auto max-w-7xl px-6 pb-15 lg:px-10"><div className="mb-7 flex items-end justify-between"><SectionHeading title="Find your kind of extraordinary" description="Explore a world of possibilities, one category at a time." /><button onClick={() => navigate('Categories')} className="hidden min-h-11 items-center gap-2 text-sm font-semibold text-blue-600 md:flex">All categories<Icon name="arrow" className="h-4 w-4" /></button></div><div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">{categories.slice(1).map((c, i) => <button onClick={() => browse(c)} key={c} className="group rounded-xl border border-slate-200 bg-white p-6 text-center transition hover:border-blue-300 hover:shadow-md"><span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-100"><Icon name={['watch', 'monitor', 'bag', 'art', 'home', 'car'][i]} className="h-6 w-6" /></span><span className="block text-sm font-semibold">{c}</span><span className="mt-1 block text-xs text-slate-600">{items.filter(p => p.category === c).length} auctions</span></button>)}</div></section>
      <section className="border-y border-slate-200 bg-white py-15"><div className="mx-auto max-w-7xl px-6 lg:px-10"><div className="text-center"><SectionHeading eyebrow="SIMPLE. SEAMLESS. REWARDING." title="Your next win is three steps away" /></div><div className="mt-11 grid gap-9 md:grid-cols-3">{[['01', 'Create your account', 'Join the community and discover a world of exceptional finds.', 'users'], ['02', 'Find it. Love it. Bid on it.', 'Explore auctions and place your bid with complete confidence.', 'gavel'], ['03', 'Win something extraordinary', 'Outbid the competition and make your next great find yours.', 'bag']].map(([n, title, desc, icon]) => <div className="relative text-center" key={n}><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Icon name={icon} className="h-7 w-7" /></span><p className="mt-5 text-xs font-semibold text-blue-600">STEP {n}</p><h3 className="mt-2 text-lg font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-600">{desc}</p></div>)}</div></div></section>
      <section className="mx-auto max-w-7xl px-6 py-15 lg:px-10"><div className="grid items-center gap-10 rounded-2xl bg-[#101828] p-8 text-white md:grid-cols-[1fr_1.2fr] md:p-12"><div><p className="text-xs font-semibold tracking-[.18em] text-[#f5b544]">BUILT FOR A BETTER BID</p><h2 className="mt-4 text-3xl font-bold tracking-tight">Great auctions.<br />Even greater peace of mind.</h2><p className="mt-4 text-sm leading-6 text-slate-300">A level playing field, from the first bid to the final second. That's the AuctionX difference.</p></div><div className="grid gap-6 md:grid-cols-2">{[['shield', 'Anti-sniping protection', 'Last-second bids extend the timer. Everyone gets a fair chance.'], ['users', 'Your identity stays yours', 'Anonymous bidder IDs keep your personal information private.'], ['bolt', 'Never miss a moment', 'Instant bid updates and live countdowns keep you in control.'], ['check', 'Complete transparency', 'See every bid and timestamp. No hidden moves.']].map(([icon, title, desc]) => <div key={title}><Icon name={icon} className="mb-3 text-[#f5b544]" /><h3 className="text-sm font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-300">{desc}</p></div>)}</div></div></section>
    </>}
    {page === 'Explore Auctions' && <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10"><SectionHeading eyebrow="THE EXTRAORDINARY AWAITS" title="Explore auctions" description="Discover something worth bidding for." /><div className="mt-8 flex flex-col gap-4 md:flex-row"><div className="relative min-w-0 flex-1"><Icon name="search" className="absolute left-4 top-3.5 text-slate-600" /><input aria-label="Search auctions" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search for your next great find..." className={`${field} pl-12`} /></div><select aria-label="Sort auctions" className={`${field} md:w-52`} value={sort} onChange={e => setSort(e.target.value)}>{['Ending soon', 'Price: low to high', 'Price: high to low'].map(x => <option key={x}>{x}</option>)}</select></div><div className="mt-7 grid gap-7 lg:grid-cols-[210px_1fr]"><aside className="self-start rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">Filters</h3><label className="mt-6 block text-sm font-medium">Category<select value={category} onChange={e => setCategory(e.target.value)} className={`${field} mt-2`}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label className="mt-5 block text-sm font-medium">Maximum price<input type="number" min="0" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} className={`${field} mt-2`} placeholder="No limit" /></label><button onClick={() => { setCategory('All Categories'); setMaxPrice(''); setSearch(''); }} className="mt-4 min-h-11 text-sm font-semibold text-blue-600">Reset filters</button></aside><div className="min-w-0"><div className="mb-6 flex gap-6 border-b border-slate-200" role="tablist">{['Live', 'Upcoming', 'Ended'].map(s => <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)} className={`min-h-11 border-b-2 px-2 text-sm font-semibold ${status === s ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600'}`}>{s}</button>)}</div><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{(() => { const filtered = items.filter(p => auctionStatus(p, now) === status && (category === 'All Categories' || p.category === category) && p.title.toLowerCase().includes(search.toLowerCase()) && (!maxPrice || current(p) <= Number(maxPrice))).sort((a, b) => sort === 'Ending soon' ? a.end - b.end : sort === 'Price: low to high' ? current(a) - current(b) : current(b) - current(a)); return filtered.length ? filtered.map(p => <Card key={p.id} item={p} />) : <p className="col-span-full rounded-xl bg-white p-10 text-center text-sm text-slate-600">No auctions match these filters. Try another category or price.</p>; })()}</div></div></div></main>}
    {page === 'Details' && <main className="mx-auto max-w-7xl px-6 py-10 lg:px-10"><button onClick={() => browse()} className="mb-6 min-h-11 text-sm text-slate-600">← Back to auctions / {product.category}</button><div className="grid gap-10 lg:grid-cols-2"><div><Photo product={gallery === 1 ? { ...product, image: '/images/hero-watch.jpg' } : product} className="h-96 w-full rounded-2xl md:h-[490px]" /><div className="mt-4 flex gap-3">{[0, 1].slice(0, product.category === 'Watches' ? 2 : 1).map(i => <button key={i} aria-label={`Product image ${i + 1}`} aria-pressed={gallery === i} onClick={() => setGallery(i)} className={`overflow-hidden rounded-lg border-2 ${gallery === i ? 'border-blue-600' : 'border-transparent'}`}><Photo product={i === 1 ? { ...product, image: '/images/hero-watch.jpg' } : product} className="h-20 w-24" /></button>)}</div><h2 className="mt-8 text-xl font-bold">The details make the difference</h2><p className="mt-3 text-sm leading-7 text-slate-600">{product.description || `Discover this exceptional ${product.title}, carefully selected for our curated auction collection. Beautifully maintained with distinctive craftsmanship and timeless appeal. Includes the item as pictured. This is a sample auction for demonstration purposes.`}</p><div className="mt-6 rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold">Seller · The Curated Collection</p><p className="mt-2 text-sm text-slate-600">Verified demo seller · Condition: Excellent</p></div></div><div><span className="rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800">{auctionStatus(product, now) === 'Ended' ? 'Auction ended' : auctionStatus(product, now) + ' auction'}</span><h1 className="mt-5 text-3xl font-bold tracking-tight md:text-4xl">{product.title}</h1><p className="mt-3 text-sm text-slate-600">Lot #{String(product.id).padStart(4, '0')} · {product.category}</p><div className="mt-7 rounded-xl border border-slate-200 bg-white p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-sm text-slate-600">Current highest bid</p><p className="mt-2 text-4xl font-bold">{money(current(product))}</p></div><button aria-label="Add to watchlist" aria-pressed={watchlist.includes(product.id)} onClick={() => toggleWatch(product.id)} className={secondary}><Icon name="heart" /></button></div><p className="mt-3 text-sm text-slate-600">Starting price {money(product.price)} · {product.bidders + (history.length ? 1 : 0)} bidders</p><div className="my-5 border-y border-slate-100 py-5"><p className="flex items-center gap-2 text-sm text-slate-600"><Icon name="clock" />Time remaining</p><p className={`mt-2 font-mono text-3xl font-semibold ${product.end - now < 30000 ? 'text-red-700' : 'text-slate-900'}`} aria-live="off">{remaining(product.end, now)}</p></div><form onSubmit={e => { e.preventDefault(); placeBid(); }}><label className="text-sm font-medium" htmlFor="bid">Your bid · Minimum {money(current(product) + (product.increment || 50))}</label><input id="bid" className={`${field} mt-2`} type="number" step="1" value={bidAmount} onChange={e => setBidAmount(e.target.value)} placeholder={String(current(product) + (product.increment || 50))} /><button disabled={auctionStatus(product, now) !== 'Live'} className={`${primary} mt-3 w-full disabled:cursor-not-allowed disabled:bg-slate-600`}>Place Bid</button>{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</form><p className="mt-3 text-center text-xs text-slate-600">Interactive demo · No real payments or purchases</p></div><div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Icon name="shield" />Anti-sniping protection is active</p><p className="mt-2 text-sm leading-6 text-amber-900">If a bid is placed during the final 30 seconds, the auction automatically extends by another 30 seconds.</p><button onClick={() => { setItems(v => v.map(p => p.id === selected ? { ...p, status: 'Live', end: Date.now() + 25000 } : p)); setToast('Demo: timer set to 25 seconds. Place a bid to see the extension.'); }} className="mt-2 min-h-11 text-sm font-semibold text-blue-700 underline underline-offset-4">Try the final-30-seconds demo</button></div></div></div><section className="mt-12 rounded-xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold">Transparent bids. Private identities.</h2><p className="mt-2 text-sm text-slate-600">Bidders are identified only by anonymous IDs. Highest bid appears first.</p><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[500px] text-left text-sm"><thead className="border-b text-slate-600"><tr>{['Bidder', 'Bid amount', 'Timestamp', 'Status'].map(h => <th className="py-4 font-medium" key={h}>{h}</th>)}</tr></thead><tbody>{[...history, { amount: product.price, bidder: 'Bidder #1024', time: new Date(initialTime - 120000).toISOString() }].map((b, i) => <tr key={i} className={i === 0 ? 'bg-blue-50' : 'border-t border-slate-100'}><td className="py-4 pl-2">{b.bidder}</td><td className="font-semibold">{money(b.amount)}</td><td>{new Date(b.time).toLocaleTimeString()}</td><td>{i === 0 ? 'Highest bid' : 'Outbid'}</td></tr>)}</tbody></table></div></section></main>}
    {page === 'Authentication' && <main className="mx-auto max-w-md px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <p className="mb-3 text-xs font-semibold tracking-widest text-blue-600">YOUR NEXT WIN STARTS HERE</p>
        <h1 className="text-3xl font-bold">{authCopy[auth][0]}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{authCopy[auth][1]}</p>
        {authNotice && <p role="status" className="mt-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{authNotice}</p>}
        <form key={auth} className="mt-7 space-y-5" onSubmit={submitAuth} aria-busy={authInitializing || accountPending}>
          {auth === 'Sign Up' && <label className="block text-sm font-medium">Full name<input name="name" autoComplete="name" required maxLength={120} className={`${field} mt-2`} /></label>}
          {!accountLink && <label className="block text-sm font-medium">Email address<input name="email" type="email" autoComplete={auth === 'Login' ? 'username' : 'email'} required className={`${field} mt-2`} /></label>}
          {auth !== 'Forgot Password' && <label className="block text-sm font-medium">{auth === 'Reset Password' ? 'New password' : 'Password'}<input name="password" type="password" autoComplete={auth === 'Login' ? 'current-password' : 'new-password'} minLength={auth === 'Login' ? undefined : 8} required className={`${field} mt-2`} placeholder={auth === 'Login' ? undefined : 'At least 8 characters'} /></label>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={authInitializing || accountPending} className={`${primary} w-full disabled:opacity-60`}>{authInitializing ? 'Checking account…' : accountPending ? 'Please wait…' : authCopy[auth][2]}</button>
        </form>
        <div className="mt-4 flex flex-wrap justify-between gap-3">
          {accountLink ? <button type="button" disabled={accountPending} onClick={signOut} className="min-h-11 text-sm font-medium text-blue-600">Cancel</button> :
            (auth === 'Login' ? ['Sign Up', 'Forgot Password'] as const : ['Login'] as const).map(mode => <button type="button" disabled={accountPending} onClick={() => openAuth(mode)} key={mode} className="min-h-11 text-sm font-medium text-blue-600 disabled:opacity-60">{mode === 'Login' ? 'Back to log in' : mode}</button>)}
        </div>
      </div>
    </main>}
    {page === 'Sell an Item' && <main className="mx-auto max-w-3xl px-6 py-12"><SectionHeading eyebrow="MAKE ROOM FOR SOMEONE'S NEXT GREAT FIND" title="Sell something extraordinary" description="Create an auction in this browser. Listings are saved locally, not published online." /><form className="mt-8 grid gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2 md:p-8" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const start = new Date(String(f.get('start'))).getTime(); const end = new Date(String(f.get('end'))).getTime(); if (end <= start || end <= Date.now()) { setError('End time must be after the start time and in the future.'); return; } const file = f.get('image') as File; const submit = async (image: string) => { try { const auction=await api<Product>('/auctions',{method:'POST',body:JSON.stringify({title:f.get('title'),description:f.get('description'),increment:f.get('increment'),category:f.get('category'),price:f.get('price'),image,start,end})}); setItems(v=>[...v,auction]); setToast('Auction published.'); setDashTab('My Auctions'); navigate('Dashboard'); } catch(e) { setError(e instanceof Error?e.message:'Could not publish auction.'); } }; if (file?.size) { if (file.size > 2000000) { setError('Please choose an image smaller than 2 MB.'); return; } const r = new FileReader(); r.onload = () => submit(String(r.result)); r.readAsDataURL(file); } else submit('photo-1547996160-81dfa63595aa'); }}>
      <label className="text-sm font-medium md:col-span-2">Product title<input name="title" required className={`${field} mt-2`} placeholder="What are you selling?" /></label><label className="text-sm font-medium md:col-span-2">Description<textarea name="description" required rows={4} className={`${field} mt-2`} placeholder="Tell bidders what makes it special" /></label><label className="text-sm font-medium">Category<select name="category" className={`${field} mt-2`}>{categories.slice(1).map(c => <option key={c}>{c}</option>)}</select></label><label className="text-sm font-medium">Starting price ($)<input name="price" type="number" min="1" required className={`${field} mt-2`} /></label><label className="text-sm font-medium">Minimum increment ($)<input name="increment" type="number" min="1" defaultValue="50" required className={`${field} mt-2`} /></label><label className="text-sm font-medium">Product image (up to 2 MB)<input name="image" type="file" accept="image/*" className={`${field} mt-2`} /></label>{['start', 'end'].map(t => <label key={t} className="text-sm font-medium capitalize">Auction {t} time<input name={t} required type="datetime-local" className={`${field} mt-2`} /></label>)}{error && <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p>}<button className={`${primary} md:col-span-2`}>Submit Auction</button></form></main>}
    {page === 'Dashboard' && account && <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <SectionHeading eyebrow="YOUR AUCTIONX" title={`Welcome back, ${user}.`} description="Manage your AuctionX account and explore the auction demo." />
        <button type="button" disabled={accountPending} className={`${secondary} disabled:opacity-60`} onClick={signOut}>Log out</button>
      </div>
      <p className="mt-3 text-xs text-slate-600">Your account and profile are live. Bidding and listing are demo features that need a separate auction service.</p>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      <div role="tablist" className="my-8 flex gap-5 overflow-x-auto border-b border-slate-200">{['My Active Bids', 'My Auctions', 'Won Auctions', 'Watchlist', 'Bidding History', 'Notifications', 'Profile Settings'].map(t => <button key={t} role="tab" aria-selected={dashTab === t} onClick={() => { setDashTab(t); setError(''); }} className={`min-h-12 shrink-0 border-b-2 text-sm font-semibold ${dashTab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600'}`}>{t}</button>)}</div>
      {dashTab === 'Profile Settings' ? <form key={account.id} className="max-w-lg space-y-4 rounded-xl border bg-white p-6" onSubmit={saveProfile}>
        <label className="block text-sm font-medium">Display name<input required name="name" autoComplete="name" maxLength={120} defaultValue={account.name ?? ''} className={`${field} mt-2`} /></label>
        <p className="text-sm text-slate-600">{account.email}</p>
        <button disabled={accountPending} className={`${primary} disabled:opacity-60`}>{accountPending ? 'Please wait…' : 'Save changes'}</button>
      </form> : dashTab === 'Notifications' ? <div className="rounded-xl border border-slate-200 bg-white p-6"><h3 className="font-semibold">{bidCount ? `${bidCount} local bid${bidCount === 1 ? '' : 's'} placed` : 'You’re all caught up.'}</h3><p className="mt-2 text-sm text-slate-600">Auction activity and timer-extension confirmations appear as you interact.</p></div> : dashTab === 'Bidding History' ? <div className="space-y-3">{items.flatMap(p => (bids[p.id] || []).map((b, i) => <button key={`${p.id}-${i}`} onClick={() => open(p.id)} className="flex min-h-16 w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left text-sm"><span>{p.title}</span><strong>{money(b.amount)}</strong><span className="text-slate-600">{new Date(b.time).toLocaleString()}</span></button>))}{!bidCount && <p className="py-8 text-sm text-slate-600">No bids yet. Your first great find is waiting.</p>}</div> : (() => { const collection = items.filter(p => dashTab === 'Watchlist' ? watchlist.includes(p.id) : dashTab === 'My Auctions' ? p.id > 100 : dashTab === 'Won Auctions' ? p.end <= now && !!bids[p.id]?.length : !!bids[p.id]?.length && p.end > now); return collection.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">{collection.map(p => <Card key={p.id} item={p} />)}</div> : <div className="rounded-xl border border-slate-200 bg-white p-12 text-center"><Icon name="bag" className="mx-auto mb-4 h-9 w-9 text-blue-600" /><h3 className="text-lg font-semibold">Your next chapter starts here.</h3><p className="mb-5 mt-2 text-sm text-slate-600">No items here yet. Explore the collection and find your favorite.</p><button onClick={() => browse()} className={primary}>Explore Auctions</button></div>; })()}</main>}
    {page === 'Admin Dashboard' && <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10"><SectionHeading eyebrow="DEMO MANAGEMENT CONSOLE" title="Platform overview" description="Local sample analytics. This is a UI demonstration, not a protected administrator system." /><div className="my-8 grid gap-4 md:grid-cols-4">{[['Local profiles', user ? 1 : 0], ['Active auctions', live.length], ['Completed auctions', items.filter(p => p.end <= now).length], ['Bids placed', bidCount]].map(([t, n]) => <div key={t} className="rounded-xl border border-slate-200 bg-white p-6"><p className="text-sm text-slate-600">{t}</p><p className="mt-3 text-3xl font-bold">{n}</p></div>)}</div><div className="mb-6 flex flex-wrap gap-3" role="tablist">{['Auction management', 'User management', 'Bidding activity', 'Reports & analytics'].map(t => <button role="tab" aria-selected={adminTab === t} key={t} onClick={() => setAdminTab(t)} className={adminTab === t ? primary : secondary}>{t}</button>)}</div><div className="rounded-xl border border-slate-200 bg-white p-6">{adminTab === 'User management' ? <p className="text-sm">{user ? `${user} · Local demo profile · Active` : 'No local profile created.'} No real user directory is connected.</p> : adminTab === 'Bidding activity' ? <div className="space-y-3">{Object.entries(bids).flatMap(([id, bs]) => bs.map((b, i) => <p className="border-b border-slate-100 py-3 text-sm" key={`${id}-${i}`}>{b.bidder} · Lot #{id} · {money(b.amount)} · {new Date(b.time).toLocaleString()}</p>))}{!bidCount && <p className="text-sm text-slate-600">No bidding activity in this browser yet.</p>}</div> : adminTab === 'Reports & analytics' ? <div><h3 className="font-semibold">Auction distribution</h3>{categories.slice(1).map(c => <div key={c} className="mt-5 grid grid-cols-[140px_1fr_30px] items-center gap-3 text-sm"><span>{c}</span><div className="h-3 rounded-full bg-slate-100"><div style={{ width: `${items.filter(p => p.category === c).length / items.length * 100}%` }} className="h-3 rounded-full bg-blue-600" /></div><span>{items.filter(p => p.category === c).length}</span></div>)}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr>{['Auction', 'Highest bid', 'Status', 'Action'].map(t => <th className="pb-4" key={t}>{t}</th>)}</tr></thead><tbody>{items.map(p => <tr className="border-t border-slate-100" key={p.id}><td className="py-4">{p.title}</td><td>{money(current(p))}</td><td>{p.end <= now ? 'Ended' : p.status}</td><td><button onClick={() => open(p.id)} className="min-h-11 text-blue-600">Review →</button></td></tr>)}</tbody></table></div>}</div></main>}
    {['Categories', 'How It Works', 'About Us'].includes(page) && <main className="mx-auto min-h-[550px] max-w-7xl px-6 py-16 lg:px-10"><SectionHeading eyebrow="WELCOME TO AUCTIONX" title={page === 'Categories' ? 'A world of extraordinary.' : page === 'How It Works' ? 'A better way to bid.' : 'Great finds. Fair chances.'} description={page === 'About Us' ? 'AuctionX is a university DBMS project demonstrating a transparent, privacy-first auction experience.' : 'Discover, bid, and win with confidence.'} />{page === 'Categories' ? <div className="mt-10 grid gap-5 md:grid-cols-3">{categories.slice(1).map((c, i) => <button key={c} onClick={() => browse(c)} className="rounded-xl border border-slate-200 bg-white p-8 text-left hover:border-blue-400"><Icon name={['watch', 'monitor', 'bag', 'art', 'home', 'car'][i]} className="mb-5 h-8 w-8 text-blue-600" /><h2 className="text-xl font-semibold">{c}</h2><p className="mt-2 text-sm text-slate-600">Explore the collection →</p></button>)}</div> : <div className="mt-10 grid gap-6 md:grid-cols-3">{[['Discover', 'Browse curated items and add your favorites to your personal watchlist.'], ['Bid with confidence', 'Place a bid above the minimum increment. Anonymous IDs keep identities private.'], ['A fair finish', 'Bids in the final 30 seconds add 30 seconds to the auction, so everyone has time to respond.']].map(([title, text], i) => <div key={title} className="rounded-xl border border-slate-200 bg-white p-8"><span className="text-sm font-semibold text-blue-600">0{i + 1}</span><h2 className="mt-4 text-xl font-semibold">{title}</h2><p className="mt-3 text-sm leading-7 text-slate-600">{text}</p></div>)}</div>}</main>}
    <section className="border-y border-slate-200 bg-blue-50"><div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center lg:px-10"><div><h2 className="text-2xl font-bold tracking-tight">Something extraordinary is waiting for you.</h2><p className="mt-2 text-sm text-slate-600">Your next great find is just a bid away.</p></div><button onClick={() => browse()} className={`${primary} flex shrink-0 items-center gap-3`}>Find Your Next Win<Icon name="arrow" className="h-4 w-4" /></button></div></section>
    <footer className="bg-white"><div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 md:grid-cols-[2fr_1fr_1fr_1fr] lg:px-10"><div><button onClick={() => navigate('Home')} className="min-h-11 text-2xl font-extrabold tracking-tight">Auction<span className="text-blue-600">X</span></button><p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">Extraordinary items. Transparent auctions.<br />A fair chance to win something you love.</p><p className="mt-4 flex items-center gap-2 text-xs text-slate-600"><Icon name="shield" className="h-4 w-4 text-blue-600" />Built on trust. Powered by possibility.</p></div>{[['Discover', 'Explore Auctions', 'Categories', 'How It Works'], ['Your AuctionX', 'Dashboard', 'Sell an Item', 'Authentication'], ['About AuctionX', 'About Us', 'Admin Dashboard']].map(([heading, ...links]) => <div key={heading}><h3 className="mb-3 text-sm font-semibold">{heading}</h3>{links.map(link => <button key={link} onClick={() => navigate(link)} className="block min-h-11 text-sm text-slate-600 hover:text-blue-600">{link === 'Authentication' ? 'Log In / Sign Up' : link}</button>)}</div>)}</div><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 border-t border-slate-200 px-6 py-6 text-xs text-slate-600 lg:px-10"><p>© {new Date().getFullYear()} AuctionX. All rights reserved.</p><p>University project demo · Browser-local data · No real transactions</p><p className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-green-600" />Demo ready to explore</p></div></footer>
    {toast && <div role="status" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-lg -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-600 bg-[#101828] p-5 text-sm leading-6 text-white shadow-xl"><Icon name="check" className="text-[#f5b544]" />{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification" className="ml-auto min-h-11 min-w-11 text-xl">×</button></div>}
  </div>;
}
export default App;
