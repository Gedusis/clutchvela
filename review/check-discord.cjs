// Opt-in live check. Allow only local reads and the public Discord preview response.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { revised } = require('./ports.json');
const origin = 'http://127.0.0.1:' + revised;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-networking'] });
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block'
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        const publicFeed = url.protocol === 'https:' && url.hostname.endsWith('.supabase.co')
          && url.pathname === '/functions/v1/discord-preview' && !url.search;
        if (request.method() === 'GET' && (url.origin === origin || publicFeed)) return route.continue();
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      await page.goto(origin + '/#community', { waitUntil: 'domcontentloaded' });
      const panel = page.locator('.dcCanvas').first();
      await panel.scrollIntoViewIfNeeded();
      await panel.locator('.dcLiveStatus.is-live').waitFor({ state: 'attached' });
      assert.equal(await panel.getAttribute('data-preview-source'), 'live');
      assert.equal(await panel.getAttribute('data-directory'), 'false', 'Only counts loaded');
      const channels = panel.locator('button.dcChannel');
      assert.ok(await channels.count() > 0, 'No public channels loaded');
      await panel.locator('.dcMessages article').first().waitFor({ state: 'attached' });
      console.log(width, 'Live Discord channels and messages loaded');
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
