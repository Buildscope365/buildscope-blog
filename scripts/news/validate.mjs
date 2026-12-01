import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
const dir='src/content/news';
const files=(await readdir(dir,{recursive:true})).filter(x=>x.endsWith('.md'));
const seen=new Map();
let errors=0;
for(const file of files){
 const contents=await readFile(path.join(dir,file),'utf8');
 const front=contents.match(/^---\r?\n([\s\S]*?)\r?\n---/);
 if(!front){console.error(file,'missing frontmatter');errors++;continue;}
 const field=k=>front[1].match(new RegExp('^'+k+':\\s*(.*)$','m'))?.[1]?.trim().replace(/^["']|["']$/g,'');
 if(!file.startsWith('agent-'))continue;
 for(const k of ['title','summary','date','category','sourceName','sourceUrl','draft'])if(!field(k)){console.error(file,'missing',k);errors++;}
 try{const u=new URL(field('sourceUrl'));if(u.protocol!=='https:')throw Error();u.hash='';for(const k of [...u.searchParams.keys()])if(k.startsWith('utm_'))u.searchParams.delete(k);const key=u.toString();if(seen.has(key)){console.error(file,'duplicate source',seen.get(key));errors++;}seen.set(key,file);}catch{console.error(file,'invalid source URL');errors++;}
 if(!['true','false'].includes(field('draft'))){errors++;}
 if(field('draft')==='false' && process.env.NEWS_PUBLICATION_ENABLED!=='true'){console.error(file,'publication gate closed');errors++;}
 for(const heading of ['發生咩事','同工程人有咩關係','工程白話文觀點','今日小行動','原文來源'])if(!contents.includes(heading)){console.error(file,'missing section',heading);errors++;}
}
console.log('News validation:',errors,'errors');process.exitCode=errors?1:0;
