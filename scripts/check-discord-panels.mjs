import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),root=process.env.TEMP+'/cv-launch-qa/node_modules';
const {chromium,webkit}=require(root+'/playwright'),{default:AxeBuilder}=require(root+'/@axe-core/playwright'),report=[];
for(const engine of ['chromium','webkit']){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}));
 try{for(const width of [360,390,430,1440]){
  const context=await browser.newContext({viewport:{width,height:950},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8175/',{waitUntil:'networkidle'});const cookie=page.getByRole('button',{name:'Essential only',exact:true});if(await cookie.count())await cookie.click();
  const canvas=page.locator('.dcCanvas'),chat=canvas.locator('.dcChatColumn'),members=canvas.locator('.dcMembers'),channels=canvas.locator('.dcChannels');await canvas.scrollIntoViewIfNeeded();
  if(width<500){
   await canvas.getByRole('button',{name:'Toggle members',exact:true}).click();assert.equal(await chat.isVisible(),false);assert.equal(await members.isVisible(),true);assert.equal(await channels.isVisible(),false);const close=canvas.getByRole('button',{name:'Close members',exact:true});assert.equal(await close.getAttribute('aria-expanded'),'true');assert.equal(await close.textContent(),'Back to chat');
   const bounds=await canvas.evaluate(node=>{const a=node.getBoundingClientRect(),b=node.querySelector('.dcMembers').getBoundingClientRect();return {left:Math.abs(a.left-b.left),right:Math.abs(a.right-b.right),top:b.top-a.top};});assert.ok(bounds.left<=2&&bounds.right<=2&&bounds.top>=43,'Member panel geometry');await canvas.screenshot({path:`.openai/qa/discord-members-${engine}-${width}.png`});
   await close.click();assert.equal(await chat.isVisible(),true);assert.equal(await members.isVisible(),false);await canvas.getByRole('button',{name:'Toggle channels',exact:true}).click();assert.equal(await chat.isVisible(),false);await channels.getByRole('button',{name:/feedback/}).click();assert.equal(await chat.isVisible(),true);assert.equal(await canvas.getAttribute('data-room'),'feedback');
   const feed=canvas.locator('.dcMessages');await feed.evaluate(node=>node.scrollTop=80);const position=await feed.evaluate(node=>node.scrollTop);await canvas.getByRole('button',{name:'Toggle members',exact:true}).click();await page.keyboard.press('Escape');assert.equal(await chat.isVisible(),true);assert.equal(await feed.evaluate(node=>node.scrollTop),position);assert.equal(await canvas.getByRole('button',{name:'Toggle members',exact:true}).evaluate(node=>node===document.activeElement),true);
   await page.locator('.dcExpand').click();await canvas.getByRole('button',{name:'Toggle members',exact:true}).click();await page.keyboard.press('Escape');assert.equal(await page.locator('dialog').evaluate(node=>node.open),true);assert.equal(await chat.isVisible(),true);await page.keyboard.press('Escape');assert.equal(await page.locator('dialog').evaluate(node=>node.open),false);
  }else{assert.equal(await chat.isVisible(),true);assert.equal(await members.isVisible(),true);assert.equal(await channels.isVisible(),true);const geometry=await canvas.evaluate(node=>{const a=node.querySelector('.dcChatColumn').getBoundingClientRect(),b=node.querySelector('.dcMembers').getBoundingClientRect();return a.right<=b.left+1;});assert.equal(geometry,true);}
  const axe=await new AxeBuilder({page}).include('.dcCanvas').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);report.push({engine,width,passed:true});await context.close();
 }}finally{await browser.close();}
}
await writeFile('.openai/qa/discord-panels.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
