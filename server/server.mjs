import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { dirname, resolve } from 'node:path';

const port = Number(process.env.API_PORT || 3001);
const dataFile = resolve(process.env.AUCTIONX_DATA_FILE || 'data/auctionx.json');
const now = Date.now();
const seed = [
  [1,'Rolex Submariner Date','Watches',8450,24,'photo-1547996160-81dfa63595aa',8235000,'Live'],
  [2,'Leica Q2 Digital Camera','Electronics',2850,18,'photo-1516035069371-29a1b244cc32',14542000,'Live'],
  [3,'Air Jordan 1 Retro High OG','Fashion',420,32,'photo-1600185365483-26d7a4cc7519',3720000,'Live'],
  [4,'Mid-Century Lounge Chair','Home & Living',1250,12,'photo-1567538096630-e0c55bd6374c',23250000,'Live'],
  [5,'Abstract Canvas No. 08','Art & Collectibles',680,9,'photo-1541961017774-22349e4a1262',86400000,'Upcoming'],
  [6,'Marshall Stanmore Speaker','Electronics',240,16,'photo-1608043152269-423dbba4e7e1',-1000,'Ended'],
].map(([id,title,category,price,bidders,image,duration,status]) => ({ id,title,category,price,bidders,image,end:now+duration,status,increment:50 }));
let db;
try { db = JSON.parse(await readFile(dataFile, 'utf8')); } catch { db = { auctions: seed, bids: {}, users: [], sessions: {}, watchlists: {} }; }
const persist = async () => { await mkdir(dirname(dataFile), { recursive: true }); await writeFile(dataFile, JSON.stringify(db, null, 2)); };
const send = (res, code, value) => { res.writeHead(code, { 'content-type':'application/json; charset=utf-8', 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, authorization', 'access-control-allow-methods':'GET, POST, PUT, PATCH, OPTIONS' }); res.end(JSON.stringify(value)); };
const body = req => new Promise((ok, fail) => { let raw=''; req.on('data', c => raw+=c); req.on('end', () => { try { ok(raw ? JSON.parse(raw) : {}); } catch { fail(new Error('Invalid JSON body')); } }); });
const actor = req => db.sessions[(req.headers.authorization || '').replace(/^Bearer\s+/i,'')];
const hash = password => { const salt=randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password,salt,64).toString('hex')}`; };
const matches = (password, encoded) => { const [salt,hex]=encoded.split(':'); const expected=Buffer.from(hex,'hex'); const actual=scryptSync(password,salt,64); return expected.length===actual.length && timingSafeEqual(expected,actual); };
const effectiveStatus = (auction, time=Date.now()) => auction.end<=time ? 'Ended' : auction.start!=null ? (auction.start>time?'Upcoming':'Live') : auction.status;
const server = createServer(async (req,res) => {
  if (req.method==='OPTIONS') return send(res,204,{});
  const url=new URL(req.url,'http://localhost'); const path=url.pathname;
  try {
    if (path==='/api/health') return send(res,200,{ok:true});
    if (path==='/api/state' && req.method==='GET') { const user=actor(req); const auctions=db.auctions.map(a=>({...a,status:effectiveStatus(a)})); return send(res,200,{ auctions,bids:db.bids,watchlist:user?(db.watchlists[user.id]||[]):[],user:user?{id:user.id,name:user.name,email:user.email}:null }); }
    if (path==='/api/auth' && req.method==='POST') {
      const { email,password,name }=await body(req); if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length<8) return send(res,400,{error:'Enter a valid email and a password with at least 8 characters.'});
      let user=db.users.find(x=>x.email.toLowerCase()===email.toLowerCase());
      if(user && !matches(password,user.password)) return send(res,401,{error:'Email or password is incorrect.'});
      if(!user){ if(!name) return send(res,404,{error:'Account not found. Choose Sign Up to create one.'}); user={id:randomBytes(12).toString('hex'),email,name,password:hash(password)}; db.users.push(user); }
      const token=randomBytes(32).toString('hex'); db.sessions[token]={id:user.id,name:user.name,email:user.email}; await persist(); return send(res,200,{token,user:{id:user.id,name:user.name,email:user.email}});
    }
    if (path==='/api/auth/logout' && req.method==='POST') { delete db.sessions[(req.headers.authorization||'').replace(/^Bearer\s+/i,'')]; await persist(); return send(res,200,{ok:true}); }
    if (path==='/api/auctions' && req.method==='POST') {
      const user=actor(req); if(!user) return send(res,401,{error:'Sign in to create an auction.'});
      const x=await body(req); const start=Number(x.start), end=Number(x.end), price=Number(x.price), increment=Number(x.increment);
      if(!x.title?.trim() || !x.description?.trim() || !x.category || !Number.isFinite(price) || price<=0 || !Number.isFinite(increment) || increment<=0 || end<=start || end<=Date.now()) return send(res,400,{error:'Auction details or dates are invalid.'});
      const auction={id:Date.now(),title:x.title.trim(),description:x.description.trim(),category:x.category,price,bidders:0,image:x.image||'photo-1547996160-81dfa63595aa',start,end,status:start>Date.now()?'Upcoming':'Live',increment,sellerId:user.id}; db.auctions.push(auction); await persist(); return send(res,201,auction);
    }
    const bidMatch=path.match(/^\/api\/auctions\/(\d+)\/bids$/);
    if(bidMatch && req.method==='POST') {
      const user=actor(req); if(!user) return send(res,401,{error:'Sign in to place a bid.'});
      const auction=db.auctions.find(a=>a.id===Number(bidMatch[1])); if(!auction) return send(res,404,{error:'Auction not found.'});
      const amount=Number((await body(req)).amount); const bids=db.bids[auction.id]||[]; const highest=bids[0]?.amount ?? auction.price;
      const status=effectiveStatus(auction); if(status!=='Live') return send(res,409,{error:status==='Upcoming'?'This auction has not started yet.':'This auction has ended.'});
      auction.status='Live';
      if(!Number.isFinite(amount)||amount<highest+(auction.increment||50)) return send(res,409,{error:`Enter at least $${highest+(auction.increment||50)}.`});
      const bid={amount,time:new Date().toISOString(),bidder:`Bidder #${user.id.slice(0,4)} (You)`}; db.bids[auction.id]=[bid,...bids]; const extended=auction.end-Date.now()<=30000; if(extended) auction.end+=30000; await persist(); return send(res,201,{bid,extended,auction});
    }
    const watchMatch=path.match(/^\/api\/watchlist\/(\d+)$/);
    if(watchMatch && req.method==='PUT') { const user=actor(req); if(!user)return send(res,401,{error:'Sign in to save your watchlist.'}); const id=Number(watchMatch[1]); if(!db.auctions.some(a=>a.id===id))return send(res,404,{error:'Auction not found.'}); const list=new Set(db.watchlists[user.id]||[]); if(list.has(id))list.delete(id);else list.add(id); db.watchlists[user.id]=[...list]; await persist(); return send(res,200,{watchlist:db.watchlists[user.id]}); }
    if(path==='/api/profile' && req.method==='PATCH') { const user=actor(req);if(!user)return send(res,401,{error:'Sign in first.'}); const {name}=await body(req);if(!name?.trim())return send(res,400,{error:'Display name is required.'}); const stored=db.users.find(x=>x.id===user.id);stored.name=name.trim(); for(const s of Object.values(db.sessions))if(s.id===user.id)s.name=stored.name;await persist();return send(res,200,{user:{id:user.id,name:stored.name,email:user.email}}); }
    if(path==='/api/admin' && req.method==='GET') { if(!actor(req))return send(res,401,{error:'Sign in required.'}); return send(res,200,{userCount:db.users.length,auctions:db.auctions,bids:db.bids}); }
    return send(res,404,{error:'Route not found.'});
  } catch(error) { return send(res,400,{error:error.message||'Request failed.'}); }
});
server.listen(port,'0.0.0.0',()=>console.log(`AuctionX API listening on http://localhost:${port}`));
