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
const feedback = dom.window.document.querySelector('#community + #reviews #player-feedback');
assert.equal(feedback?.querySelectorAll('article.rvCard').length,12,'Missing public Discord feedback after the community');
assert.ok(!feedback.querySelector('img, [data-review]') && !dom.window.document.querySelector('#all-reviews'), 'Private gallery in storefront');
assert.ok(!preview.markup.includes('player-feedback') && !preview.script.includes('startReviewLoop'), 'Reviews in closed preview');
assert.ok(script.includes('startReviewLoop(publicFeedback') && script.includes('iterations:Infinity'), 'Missing continuous review motion');
// Simulate the Web Animations clock so a static rail or a jump on resume fails the release.
let onMotionChange;
const media = { matches:false, addEventListener(_,fn){onMotionChange=fn;} };
const animation = { currentTime:0, playState:'running',
  pause(){this.playState='paused';}, play(){this.playState='running';} };
feedback.firstElementChild.getBoundingClientRect=()=>({width:3600});
dom.window.HTMLElement.prototype.animate=(frames,options)=>{
  assert.equal(frames.at(-1).transform,'translateX(-50%)');
  assert.equal(options.iterations,Infinity);
  animation.currentTime=options.duration/4;
  return animation;
};
const init=script.slice(script.indexOf('function startReviewLoop('),script.indexOf("$('#questions').innerHTML"));
new Script(init).runInNewContext({$:s=>dom.window.document.querySelector(s),document:dom.window.document,
  matchMedia:()=>media,clearTimeout,setTimeout});
assert.equal(feedback.querySelectorAll('.rvGroup').length,2);
assert.equal(feedback.querySelectorAll('.rvGroup[aria-hidden=true]').length,1);
const pause=dom.window.document.querySelector('.rvPause'),toggle=dom.window.document.querySelector('.rvAll');
pause.click();
assert.equal(animation.playState,'paused');
assert.equal(feedback.scrollLeft,900);
toggle.click();
assert.ok(feedback.classList.contains('isExpanded'));
toggle.click();
assert.equal(animation.playState,'paused');
pause.click();
assert.equal(animation.playState,'running');
assert.equal(animation.currentTime,15000);
media.matches=true;
onMotionChange();
assert.equal(animation.playState,'paused');
assert.ok(pause.hidden);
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
