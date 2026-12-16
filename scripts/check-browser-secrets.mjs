// Pattern-based guard: reports file paths/categories, never credential values.
import {readdir,readFile} from 'node:fs/promises';import path from 'node:path';
const textFiles=/\.(?:[cm]?js|tsx?|html|css|json|map|svg|txt|xml)$/i;
const patterns=[['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],['stripe-secret',/\b(?:sk|rk)_(?:live|test)_[a-zA-Z0-9]{16,}/],['supabase-secret',/\bsb_secret_[a-zA-Z0-9_-]{20,}/],['openai-secret',/\bsk-(?:proj-|svcacct-)[a-zA-Z0-9_-]{30,}/]];
let scanned=0;const findings=[];
async function scan(dir){for(const item of await readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())await scan(file);else if(item.isFile()&&textFiles.test(item.name)){scanned++;const text=await readFile(file,'utf8');for(const [kind,pattern]of patterns)if(pattern.test(text))findings.push({file,kind});for(const token of text.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){try{if(JSON.parse(Buffer.from(token[0].split('.')[1],'base64url').toString()).role==='service_role')findings.push({file,kind:'service-role-jwt'})}catch{/* Non-JWT text. */}}}}}
for(const dir of ['src','public','dist','release'])await scan(dir);
console.log(JSON.stringify({scanned,findings},null,2));if(findings.length)process.exitCode=1;
