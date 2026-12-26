// Release guard for the anonymous, price-only frontend. Run before preparing a Sites snapshot.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const root = '.openai/public-release';
const files = readdirSync(root,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile());
const contents = name => readFileSync(join(root,name),'utf8');
const index = contents('index.html');
assert.match(index,/connect-src 'self' https:\/\/discord\.com\/api\/v10\/invites\/; form-action 'none'/);
assert.match(index,/name="robots" content="noindex"/);
assert.match(contents('app.js'),/Can I order now\?/);
assert.ok(files.some(file=>file.parentPath.split(/[\\/]/).includes('ranks')),'Missing rank assets');
let js='';
for (const file of files) {
  assert.doesNotMatch(file.name,/^(avatar-|review-|career-)|^\.env/);
  if (!/\.(css|js|html|xml|txt)$/.test(file.name))continue;
  const body=readFileSync(join(file.parentPath,file.name),'utf8');
  if (file.name.endsWith('.js'))js+=body;
  if (/sb_(?:secret|publishable)_[\w-]{8,}|https:\/\/[\w-]+\.supabase\.co|\/functions\/v1\/discord-preview|full-app:start|const reviews = \[/.test(body))
    throw Error('Restricted content found in '+file.name);
}
assert.ok(js.includes('Explore prices · Orders closed') && !js.includes('id="feedbackRail"'),'Check preview homepage');
assert.ok(js.includes('Public preview') && js.includes('Orders closed'),'Missing preview notices');
assert.ok(js.includes('Browse Discord channels') && js.includes('Example preview') && js.includes('dcExpand'),'Missing interactive Discord preview');
console.log('Public build has preview notices, local rank artwork and no embedded project credentials or review assets.');
