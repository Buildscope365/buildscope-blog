/** Member routes are always Worker-first. No paid content is included in static assets. */
export interface ReaderEnv {
  READER_DB?: D1Database;
  READER_BOOKS?: R2Bucket;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  READER_ADMIN_EMAILS?: string;
  CMS_ORIGIN?: string;
  PREVIEW_MODE?: string;
}
type Member = {id:string;email:string;active:number;starts_at:number;access_until:number;membership_type:string};
const baseHeaders = {"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin","X-Robots-Tag":"noindex, nofollow","Vary":"Cookie, Cf-Access-Jwt-Assertion"};
const deny=(status:number)=>new Response(null,{status,headers:baseHeaders});
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...baseHeaders,"Content-Type":"application/json; charset=utf-8"}});
const html=(content:string,status=200)=>new Response(content,{status,headers:{...baseHeaders,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
const cookie=(r:Request,n:string)=>r.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1);
const b64=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const hex=(bytes:Uint8Array)=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
async function hash(value:string){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));}
async function identity(r:Request,e:ReaderEnv):Promise<string|null>{
  if(!e.ACCESS_TEAM_DOMAIN || !e.ACCESS_AUD || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(e.ACCESS_TEAM_DOMAIN)) return null;
  const jwt=r.headers.get('Cf-Access-Jwt-Assertion'); if(!jwt || jwt.length>12000) return null;
  const parts=jwt.split('.'); if(parts.length!==3) return null;
  try {
    const header=JSON.parse(new TextDecoder().decode(b64(parts[0])));
    const claim=JSON.parse(new TextDecoder().decode(b64(parts[1])));
    const now=Math.floor(Date.now()/1000);
    if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>200||claim.iss!==`https://${e.ACCESS_TEAM_DOMAIN}`||!Array.isArray(claim.aud)||!claim.aud.includes(e.ACCESS_AUD)||typeof claim.exp!=='number'||claim.exp<=now||typeof claim.iat!=='number'||claim.iat>now+60|| (typeof claim.nbf==='number'&&claim.nbf>now+60)||typeof claim.email!=='string'||claim.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claim.email)) return null;
    const keys=await fetch(`https://${e.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`,{signal:AbortSignal.timeout(3000)});
    if(!keys.ok) return null;
    const certs=await keys.json() as {keys?:(JsonWebKey & {kid?:string})[]};
    const key=certs.keys?.find(k=>k.kid===header.kid&&k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig'); if(!key)return null;
    const publicKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,b64(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))return null;
    return claim.email.toLowerCase();
  }catch{return null;}
}
async function session(r:Request,e:ReaderEnv,email:string):Promise<Member|null>{
 const token=cookie(r,'__Host-bs_reader');if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 const now=Math.floor(Date.now()/1000);
 const m=await e.READER_DB!.prepare('SELECT m.* FROM reader_sessions s JOIN reader_members m ON s.member_id=m.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND m.email=? COLLATE NOCASE AND m.active=1 AND m.starts_at<=? AND m.access_until>?').bind(await hash(token),now,email,now,now).first<Member>();return m??null;
}
async function allowRequest(e:ReaderEnv,id:string,scope:string,limit:number):Promise<boolean>{
 const windowId=Math.floor(Date.now()/60000);
 const hit=await e.READER_DB!.prepare('INSERT INTO reader_rate_limits(member_id,scope,window_id,hits) VALUES(?,?,?,1) ON CONFLICT(member_id,scope,window_id) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits').bind(id,scope,windowId,limit).first();
 return !!hit;
}
async function entitled(e:ReaderEnv,m:Member,slug:string){return !!await e.READER_DB!.prepare('SELECT 1 FROM reader_entitlements WHERE member_id=? AND book_slug=?').bind(m.id,slug).first();}
function escape(s:string){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}
const shell=(title:string,body:string)=>`<!doctype html><html lang="zh-Hant-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | BuildScope</title><style>body{margin:0;background:#f3f5f8;color:#082b50;font:16px system-ui}header{background:#082b50;color:white;padding:18px}main{max-width:900px;margin:auto;padding:20px}a,button{color:#082b50}button,input,select{font:inherit;padding:10px}button{background:#ffd500;border:0;border-radius:6px;cursor:pointer}nav{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.frame{overflow:auto;touch-action:pan-x pan-y;border-radius:8px;background:#082b50;text-align:center}.frame img{display:block;width:100%;height:auto;max-width:720px;margin:auto}.frame.zoom img{max-width:none;width:150%;cursor:grab}small{color:#53657a}.card{background:white;border-radius:10px;padding:20px;margin:12px 0}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #ccc;text-align:left}</style><header><strong>BuildScope 工程白話文</strong> · Private Reader</header><main>${body}</main></html>`;
const redirect=(path:string,cookieHeader?:string)=>new Response(null,{status:303,headers:{...baseHeaders,Location:path,...(cookieHeader?{'Set-Cookie':cookieHeader}:{})}});
const setCookie=(value:string,age:number)=>`__Host-bs_reader=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
const originOk=(r:Request,e:ReaderEnv)=>r.headers.get('Origin')===new URL(r.url).origin && (!e.CMS_ORIGIN||new URL(r.url).origin===e.CMS_ORIGIN);
export async function handlePrivateReader(r:Request,e:ReaderEnv):Promise<Response>{
 const path=new URL(r.url).pathname; const isApi=path.startsWith('/api/');
 if(!e.READER_DB||!e.READER_BOOKS||!e.ACCESS_TEAM_DOMAIN||!e.ACCESS_AUD)return deny(503);
 if(e.PREVIEW_MODE==='true')return deny(404); // Preview requires an explicitly isolated Worker and resources.
 try{
 const email=await identity(r,e);if(!email)return deny(401);
 const now=Math.floor(Date.now()/1000);
 if(path==='/members/login/'&&r.method==='GET'){
   const m=await e.READER_DB.prepare('SELECT * FROM reader_members WHERE email=? COLLATE NOCASE AND active=1 AND starts_at<=? AND access_until>?').bind(email,now,now).first<Member>();if(!m)return deny(403);
   const token=hex(crypto.getRandomValues(new Uint8Array(32)));await e.READER_DB.prepare('INSERT INTO reader_sessions(token_hash,member_id,expires_at) VALUES(?,?,?)').bind(await hash(token),m.id,now+3600).run();
   return redirect('/members/library/',setCookie(token,3600));
 }
 if(path==='/members/logout/'&&r.method==='POST'){
   if(!originOk(r,e))return deny(403);
   const t=cookie(r,'__Host-bs_reader');if(t&&/^[a-f0-9]{64}$/.test(t))await e.READER_DB.prepare('UPDATE reader_sessions SET revoked_at=? WHERE token_hash=?').bind(now,await hash(t)).run();
   return redirect('/members/',setCookie('',0));
 }
 if(path==='/members/'&&r.method==='GET')return html(shell('會員閱讀',`<h1>會員閱讀</h1><p>以電郵一次性驗證登入，並核對有效會籍及閱讀權限。</p><a href="/members/login/">進入私人閱讀庫</a>`));
 const m=await session(r,e,email);if(!m)return isApi?deny(401):redirect('/members/login/');
 if(path==='/members/library/'&&r.method==='GET')return html(shell('Pocket Library',`<nav><h1>Pocket Library</h1><form action="/members/logout/" method="post"><button>登出</button></form></nav><input id="search" type="search" placeholder="搜尋 Pocket Guide"><section id="books" aria-live="polite"></section><script src="/reader-static/client.js" defer></script>`));
 if(path==='/members/reader/nec-006/'&&r.method==='GET'){
   if(!await entitled(e,m,'nec-006'))return deny(403);
   const book=await e.READER_DB.prepare('SELECT * FROM reader_books WHERE slug=? AND published=1').bind('nec-006').first();if(!book)return deny(404);
   return html(shell('NEC-006',`<nav><a href="/members/library/">← Pocket Library</a><form action="/members/logout/" method="post"><button>登出</button></form></nav><h1>NEC-006｜講互信，就要放棄合約權利？</h1><p>Does trust mean giving up your rights?</p><div class="frame" id="frame"><img id="page" alt="NEC-006 漫畫頁" draggable="false"></div><nav><button id="prev">上一頁</button><output id="counter" aria-live="polite"></output><button id="next">下一頁</button><button id="zoom">放大</button><button id="fullscreen">全螢幕</button></nav><small>僅供個人閱讀；畫面擷取及錄影無法完全阻止。</small><script src="/reader-static/client.js" defer></script>`));
 }
 if(path==='/api/members/books'&&r.method==='GET'){
  const rows=await e.READER_DB.prepare('SELECT b.slug,b.episode,b.title,b.subtitle,b.category,b.page_count,COALESCE(p.page,1) page FROM reader_books b JOIN reader_entitlements a ON a.book_slug=b.slug LEFT JOIN reader_progress p ON p.book_slug=b.slug AND p.member_id=? WHERE b.published=1 AND a.member_id=? ORDER BY b.episode DESC').bind(m.id,m.id).all();return json(rows.results);
 }
 const page=/^\/api\/members\/books\/([a-z0-9-]{1,60})\/(0[1-9]|[1-9][0-9])$/.exec(path);
 if(page&&r.method==='GET'){
  const [,slug,p]=page;if(!await entitled(e,m,slug))return deny(403);if(!await allowRequest(e,m.id,'image',60))return deny(429);
  const book=await e.READER_DB.prepare('SELECT page_count FROM reader_books WHERE slug=? AND published=1').bind(slug).first<{page_count:number}>();if(!book||Number(p)>book.page_count)return deny(404);
  const object=await e.READER_BOOKS.get(`${slug}/P${p}.png`);if(!object)return deny(404);
  // Overlay is deliberately visible but can be stripped by a determined user; stronger raster watermarking needs image processing.
  if(object.size>8_000_000)return deny(413);
  const bytes=new Uint8Array(await object.arrayBuffer());let encoded='';for(let i=0;i<bytes.length;i+=32768) encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+32768)));
  const notice=escape(`Member ${m.id.slice(0,12)} · Personal use only`);
  const marks=Array.from({length:5},(_,i)=>`<text x="50%" y="${15+i*19}%" text-anchor="middle" fill="#082b50" fill-opacity=".28" font-size="26" transform="rotate(-17 576 768)">${notice}</text>`).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1152 1536"><image width="1152" height="1536" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/png;base64,${encoded}"/>${marks}</svg>`;
  return new Response(svg,{headers:{...baseHeaders,'Content-Type':'image/svg+xml','Content-Disposition':'inline'}});
 }
 if(path==='/api/members/progress'&&r.method==='POST'){
  if(!originOk(r,e))return deny(403);const data=await r.json().catch(()=>null) as {slug?:string;page?:number}|null;
  if(data?.slug!=='nec-006'||!Number.isInteger(data.page)||data.page!<1||data.page!>10||!await entitled(e,m,data.slug))return deny(400);
  await e.READER_DB.prepare('INSERT INTO reader_progress(member_id,book_slug,page,updated_at) VALUES(?,?,?,?) ON CONFLICT(member_id,book_slug) DO UPDATE SET page=excluded.page,updated_at=excluded.updated_at').bind(m.id,data.slug,data.page,now).run();return json({ok:true});
 }
 const admin=e.READER_ADMIN_EMAILS?.split(',').map(x=>x.trim().toLowerCase()).includes(email)===true;
 if(path.startsWith('/api/members/admin/')||path==='/members/admin/'){
  if(!admin)return deny(403);
  if(path==='/members/admin/'&&r.method==='GET')return html(shell('會員管理',`<h1>會員管理</h1><p>管理會籍及授權。所有變更需經已驗證管理員身份。</p><div id="admin"></div><script src="/reader-static/admin.js" defer></script>`));
  if(path==='/api/members/admin/list'&&r.method==='GET'){
   const q=new URL(r.url).searchParams.get('q')?.trim()??'';if(q.length>100)return deny(400);
   const rows=await e.READER_DB.prepare('SELECT id,email,membership_type,active,starts_at,access_until,created_at,updated_at FROM reader_members WHERE email LIKE ? ESCAPE \'\\\' ORDER BY updated_at DESC LIMIT 100').bind('%'+q.replace(/[\\%_]/g,'\\$&')+'%').all();return json(rows.results);
  }
  if(path==='/api/members/admin/export'&&r.method==='GET'){
   const rows=await e.READER_DB.prepare('SELECT id,email,membership_type,active,starts_at,access_until FROM reader_members LIMIT 10000').all();
   const cols=['id','email','membership_type','active','starts_at','access_until'];const safe=(v:unknown)=>'"'+String(v??'').replace(/^[\s]*[=+@\-]/,"'").replace(/"/g,'""')+'"';
   return new Response([cols.join(','),...rows.results.map(row=>cols.map(c=>safe(row[c])).join(','))].join('\r\n'),{headers:{...baseHeaders,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="reader-members.csv"'}});
  }
  if(path==='/api/members/admin/save'&&r.method==='POST'){
   if(!originOk(r,e))return deny(403);if(!await allowRequest(e,m.id,'admin-save',15))return deny(429);const raw=await r.text();if(raw.length>4096)return deny(413);
   let d: {id?:string;email?:string;membership_type?:string;active?:boolean;starts_at?:number;access_until?:number;books?:string[]};try{d=JSON.parse(raw);}catch{return deny(400);}
   const mail=d?.email?.trim().toLowerCase();if(!mail||mail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||!['standard','monthly','annual','trial'].includes(d.membership_type??'')||typeof d.active!=='boolean'||!Number.isSafeInteger(d.starts_at)||!Number.isSafeInteger(d.access_until)||d.starts_at!<0||d.access_until!<0||!Array.isArray(d.books)||d.books.some(b=>b!=='nec-006'))return deny(400);
   const id=d.id??crypto.randomUUID();if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id))return deny(400);
   const statements=[
    e.READER_DB.prepare('INSERT INTO reader_members(id,email,membership_type,active,starts_at,access_until,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,membership_type=excluded.membership_type,active=excluded.active,starts_at=excluded.starts_at,access_until=excluded.access_until,updated_at=excluded.updated_at').bind(id,mail,d.membership_type,d.active?1:0,d.starts_at,d.access_until,now,now),
    e.READER_DB.prepare('DELETE FROM reader_entitlements WHERE member_id=?').bind(id),
    ...d.books.map(b=>e.READER_DB!.prepare('INSERT INTO reader_entitlements(member_id,book_slug) VALUES(?,?)').bind(id,b)),
    ...(!d.active?[e.READER_DB.prepare('UPDATE reader_sessions SET revoked_at=? WHERE member_id=? AND revoked_at IS NULL').bind(now,id)]:[]),
   ];
   await e.READER_DB.batch(statements);return json({ok:true,id});
  }
 }
 return deny(404);
 }catch{return deny(503);}
}
