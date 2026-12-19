import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { handlePrivateReader } from '../worker/private-reader.ts';
const url='https://buildscope-blog.com';
test('private routes fail closed without bindings or Access configuration', async () => {
 for (const path of ['/members/library/','/members/reader/nec-006/','/api/members/books/nec-006/01','/api/members/admin/list']) {
  const r=await handlePrivateReader(new Request(url+path),{});
  assert.equal(r.status,503);assert.match(r.headers.get('Cache-Control')??'',/no-store/);
 }
});
test('forged identity header and invalid JWT cannot open member routes', async () => {
 const env={READER_DB:{} as D1Database,READER_BOOKS:{} as R2Bucket,ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'correct-aud'};
 const r=await handlePrivateReader(new Request(url+'/api/members/books/nec-006/01',{headers:{'Cf-Access-Authenticated-User-Email':'member@example.com','Cf-Access-Jwt-Assertion':'invalid','Cookie':'__Host-bs_reader='+ 'a'.repeat(64)}}),env);
 assert.equal(r.status,401);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
});
test('preview cannot read member content',async()=>{
 const r=await handlePrivateReader(new Request(url+'/members/library/'),{READER_DB:{} as D1Database,READER_BOOKS:{} as R2Bucket,ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',ACCESS_AUD:'aud',PREVIEW_MODE:'true'});
 assert.equal(r.status,404);
});
