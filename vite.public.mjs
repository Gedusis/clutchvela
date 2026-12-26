// Both public builds omit the private Discord gallery. Only the price preview freezes the catalog.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.ts';

const faq = [
  ['Can I order now?', 'Orders are closed during the public preview. Explore the calculators without signing in or sharing game credentials.'],
  ['How do I get a price?', 'Select a game and service, then set a goal. The calculator updates the estimate as you change your options.'],
  ['What can I work on in coaching?', 'Compare individual sessions for Valorant or CS2 and choose a focus for your practice.'],
  ['Can I save a quote?', 'Use Save quote in the calculator to keep your selections in this browser.'],
];

function landingMarkup(preview) {
  const dom = new JSDOM(readFileSync('dist/index.html','utf8'));
  const doc = dom.window.document;
  const one = selector => doc.querySelector(selector);
  doc.querySelectorAll('#reviews, #all-reviews, .joinFaces').forEach(node=>node.remove());
  if (preview) {
    doc.querySelectorAll('.launcher, .chat, .footerMethods, a[href="#reviews"], a[href="/results"], a[href="/team"], a[href="/become-a-booster"], a[href^="/auth"], a[href="/membership"], a[href^="/contact"]').forEach(node=>node.remove());
    previewGuide(one);
    for (const slot of doc.querySelectorAll('[data-booster-slot]')) slot.remove();
  } else {
    for (const link of doc.querySelectorAll('a[href="#reviews"]')) link.href='/results';
    one('.heroProof').innerHTML='<span class="previewNote">Check your total before you pay</span>';
    one('.orderGuideSteps article:last-child p').textContent='Review the total and currency, then choose a payment method on Stripe. For a custom goal or deadline, confirm the price and timing with support first.';
    one('.cardCheckout').textContent='Cards and wallets via Stripe';
    one('.cardMarks + p').textContent='Stripe shows eligible payment methods, including PayPal, at checkout.';
  }
  const [,price,plans] = doc.querySelectorAll('.proofCards article');
  if(preview) card(price,'Pricing','See the total.','Compare options and check the price for your goal.','#services','Compare prices');
  card(plans,'Coaching','Plan your session.','Explore coaching formats and practice options for both games.','/coaching','Explore coaching');
  one('.communityIntro > p').textContent='Browse the channels here, then join Discord to ask about services or training.';
  const markup = dom.serialize();
  dom.window.close();
  return markup;
}

function previewGuide(one) {
  const account = one('.accountLink');
  account.href = '#faq';
  account.textContent = 'Public preview';
  account.setAttribute('aria-label','Public preview information');
  one('.heroProof').innerHTML = '<span class="previewNote">Explore prices · Orders closed</span>';
  one('.orderGuide').innerHTML = '<summary>How to compare prices</summary><div class="orderGuidePanel"><div class="orderGuideSteps">'+[
    ['Select a service','Choose Valorant or CS2, then open a calculator.'],
    ['Set your goal','Change your rank, level or session length to see the total.'],
    ['Stay private','No orders or sign-in during the preview. Never share a password in Discord.'],
  ].map(([title,text])=>'<article><h3>'+title+'</h3><p>'+text+'</p></article>').join('')+'</div></div>';
}

function card(element, label, title, copy, link, action) {
  element.querySelector('small').textContent = label;
  element.querySelector('h3').textContent = title;
  element.querySelector('.proofData').outerHTML = '<p>'+copy+'</p>';
  element.querySelector('a')?.remove();
  const a=element.ownerDocument.createElement('a');
  a.href=link;
  a.textContent=action;
  element.append(a);
}

// Only anonymous rows explicitly listed as available. No session or private storage access.
async function readCatalog() {
  const api = new URL(process.env.VITE_SUPABASE_URL);
  const apikey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/$/.test(api.href) || !apikey?.startsWith('sb_publishable_')) throw Error('Expected the public catalog settings');
  const load = async path => {
    const response = await fetch(new URL(path,api), {headers:{apikey},redirect:'error',signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw Error('Public catalog unavailable ('+response.status+')');
    return response;
  };
  const assets = new Map();
  const rows = await (await load('/rest/v1/account_listings_public?status=eq.available&select=slug,price_cents,status,created_at,details&order=slug')).json();
  const listings=rows.filter(row=>row.status==='available' && !row.details?.demo && !/^demo-/i.test(row.slug));
  const fields = new Set('rank level skins title images region peak_rr peak_rank highlights rp_balance vp_balance description skins_count agents_owned last_act_rank warranty_days email_access_included'.split(' '));
  for (const row of listings) {
    row.details=Object.fromEntries(Object.entries(row.details).filter(([field])=>fields.has(field)));
    row.details.skins = row.details.skins.map(({name,tier,weapon,collection,is_featured})=>({name,tier,weapon,collection,is_featured}));
    const photos = [];
    for (const {storage_path,alt,is_cover,sort_order} of row.details.images) {
      if (!/^[\w./-]+\.webp$/i.test(storage_path) || storage_path.includes('..')) throw Error('Check the public photo format');
      const response=await load('/storage/v1/object/account-photos/'+storage_path);
      const bytes=Buffer.from(await response.arrayBuffer());
      if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')throw Error('Invalid public photo');
      const name='catalog/'+createHash('sha256').update(bytes).digest('hex').slice(0,20)+'.webp';
      assets.set(name,bytes);
      photos.push({storage_path:name,local:'/'+name,alt,is_cover,sort_order});
    }
    row.details.images=photos;
  }
  return {listings,assets};
}

export function publicLanding(preview) {
  const markup=landingMarkup(preview);
  const shared=readFileSync('dist/app.js','utf8').replace(/\/\* private:start \*\/[\s\S]*?\/\* private:end \*\//g,'');
  const script=preview
    ? shared.replace("'use strict';", "'use strict';\nconst faq = "+JSON.stringify(faq)+';').replace(/\/\* full-app:start \*\/[\s\S]*?\/\* full-app:end \*\//g,'')
    : shared.replace(/\/\* full-app:(?:start|end) \*\//g,'');
  if(/private:|full-app:|const reviews|assets\/(?:avatar|review|career)-|feedbackRail|href="#reviews"/.test(script+markup))throw Error('Review public landing assets');
  if(!markup.includes('class="dcCanvas"') || !markup.includes('id="dialogBody"') || !script.includes("$('.dcExpand').onclick"))throw Error('Missing interactive Discord window');
  return {markup,script};
}

export default defineConfig(async env=>{
  const preview=env.mode==='public-preview';
  if((!preview && env.mode!=='storefront')||env.command!=='build')throw Error('Use build:public or build:storefront');
  if(!preview && (process.env.VITE_APP_ENV!=='production' || process.env.VITE_SITE_URL!=='https://clutchvela.com' ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(process.env.VITE_SUPABASE_URL||'') ||
    !process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')))throw Error('Supply production browser settings for the storefront');
  const {listings,assets}=preview ? await readCatalog() : {listings:[],assets:[]};
  const {markup,script}=publicLanding(preview);
  const baseConfig=base(env);
  const output=baseConfig.build.outDir;
  if(preview) baseConfig.define['import.meta.env.VITE_APP_ENV']=JSON.stringify('public-preview');
  baseConfig.define.__STOREFRONT_VERSION__=JSON.stringify(createHash('sha256').update(script).update(baseConfig.define.__STOREFRONT_VERSION__).digest('hex').slice(0,12));
  return mergeConfig(baseConfig,{
    define:preview ? {
      'import.meta.env.VITE_PREVIEW_LISTINGS':JSON.stringify(listings),
      'import.meta.env.VITE_SUPABASE_URL':JSON.stringify('https://preview.invalid'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':JSON.stringify('offline-preview'),
    } : {},
    plugins:[{
      name:'clutchvela-public-landing',
      enforce:'pre',
      load(id) {
        if(id.replaceAll('\\','/').endsWith('/dist/index.html?raw'))return 'export default '+JSON.stringify(markup);
      },
      buildStart() {
        for(const [fileName,source] of assets) this.emitFile({type:'asset',fileName,source});
      },
      transformIndexHtml:{
        order:'pre',
        handler(html) {
          const versioned=html.replaceAll('__CV_ASSET_VERSION__',JSON.parse(baseConfig.define.__STOREFRONT_VERSION__));
          if(!preview)return versioned;
          return versioned.replace('<head>','<head><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="connect-src \'self\' https://discord.com/api/v10/invites/; form-action \'none\'; object-src \'none\'; base-uri \'self\'">');
        }
      },
      closeBundle:{
        order:'post',sequential:true,
        handler(){
          writeFileSync(join(output,'app.js'),script);
          if(!preview)return;
          const map=join(output,'sitemap.xml');
          writeFileSync(map,readFileSync(map,'utf8').replace(/<url>.*?\/(?:membership|about|team|results|contact|become-a-booster)<\/loc>.*?<\/url>/g,''));
        }
      }
    }]
  });
});
