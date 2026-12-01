// Integration intentionally pending until bindings and verified login are configured.
export interface ReaderEnv {
  READER_DB?: D1Database;
  READER_BOOKS?: R2Bucket;
}
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin"};
const deny = (status:number) => new Response(null,{status,headers});
export async function privateReader(request:Request, env:ReaderEnv):Promise<Response> {
  if(request.method !== "GET") return deny(405);
  const path = new URL(request.url).pathname;
  const match = /^\/api\/members\/books\/nec-006\/(0[1-9]|10)$/.exec(path);
  if(!match) return deny(404);
  if(!env.READER_DB || !env.READER_BOOKS) return deny(503);
  const token = request.headers.get("Cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-bs_reader="))?.slice("__Host-bs_reader=".length);
  if(!token || !/^[a-f0-9]{64}$/.test(token)) return deny(401);
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  const now = Math.floor(Date.now()/1000);
  const member = await env.READER_DB.prepare("SELECT m.id FROM reader_sessions s JOIN reader_members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>? AND s.revoked_at IS NULL AND m.active=1 AND m.access_until>?").bind(hash,now,now).first<{id:string}>();
  if(!member) return deny(403);
  const image = await env.READER_BOOKS.get("nec-006/P"+match[1]+".png");
  if(!image) return deny(404);
  return new Response(image.body,{headers:{...headers,"Content-Type":"image/png","Content-Disposition":"inline"}});
}
