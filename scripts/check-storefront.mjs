// Verify the browser output without calling any external service.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
import {JSDOM} from 'jsdom';
import {publicLanding} from '../vite.public.mjs';

const root = '.openai/storefront-release';
const read = name => readFileSync(join(root, name), 'utf8');
const files = readdirSync(root, {recursive:true, withFileTypes:true}).filter(file => file.isFile());
const {markup, script} = publicLanding(false);
const preview = publicLanding(true);
new Script(script);
new Script(preview.script);
assert.ok(read('app.js') === script, 'Unexpected storefront landing script');
assert.ok(preview.markup.includes('Orders closed') && !preview.markup.includes('href="/dashboard"'));
assert.ok(preview.script.includes('Can I order now?') && !preview.script.includes('askClutchVela'));
assert.ok(script.includes('askClutchVela') && script.includes('Which payment methods do you accept?'));
const dom = new JSDOM(markup);
for (const selector of ['.accountLink[href="/dashboard"]','a[href="/results"]','a[href="/membership"]',
  'a[href="/accounts"]','[data-member-total]','[data-presence-total]','.chat','.cardMarks','.orderGuide',
  '#community .dcPreview .dcCanvas','#community .dcExpand','dialog #dialogBody']) {
  assert.ok(dom.window.document.querySelector(selector), 'Missing storefront control '+selector);
}
dom.window.close();
const api = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
assert.ok(api && key?.startsWith('sb_publishable_'), 'Missing public browser settings');
let bundle = '';
for (const file of files) {
  assert.ok(!/^(?:avatar-|review-|career-|\.env)/i.test(file.name), 'Unexpected private file '+file.name);
  if (!/\.(?:js|html|css|xml|svg|txt)$/.test(file.name)) continue;
  const body = readFileSync(join(file.parentPath, file.name), 'utf8');
  if (/(?:sk|rk)_(?:live|test)_\w+|sb_secret_[\w-]+|whsec_[\w-]{12,}|\bre_[\w-]{33}\b|-----BEGIN [\w ]*PRIVATE KEY/.test(body))
    throw Error('Possible credential in '+file.name);
  if (file.name.endsWith('.js')) bundle += body;
}
assert.ok(bundle.includes(api) && bundle.includes(key), 'Missing expected production connection');
assert.ok(!/feedbackRail|const reviews = \[|assets\/(?:review|career|avatar)-|Explore prices · Orders closed/.test(bundle), 'Private or preview content found');
assert.ok(bundle.includes('/functions/v1/discord-preview') && bundle.includes('Browse Discord channels') && bundle.includes('Example preview'), 'Missing Discord feed or interactive fallback');
assert.ok(bundle.includes('Cards and wallets via Stripe') && bundle.includes('stripe-checkout') && bundle.includes('stripe-membership-checkout'), 'Missing storefront or checkout');
console.log('Verified both homepage variants, live routes, public browser configuration and '+files.length+' storefront files.');
