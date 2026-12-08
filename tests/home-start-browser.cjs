const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

(async () => {
  const server = http.createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\/travel-map(?=\/)/, '');
    const target = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!target.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await fs.readFile(target);
      response.writeHead(200, { 'Content-Type': types[path.extname(target)] || 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    const launchOptions = { headless: true };
    if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/assets/vendor/supabase-js/2.57.4/supabase.js', route =>
      route.fulfill({ contentType: 'text/javascript', body: '' })
    );
    await page.addInitScript(() => {
      class DistrictLayer {
        setStyles() {}
        show() {}
        hide() {}
      }
      window.AMap = {
        Map: class {
          constructor(id) { this.container = document.getElementById(id); }
          add() {}
          addControl() {}
          resize() {}
          setFitView() {}
        },
        Marker: class {
          constructor({ content }) { this.content = content; }
          setMap(map) {
            this.content.remove();
            map?.container.append(this.content);
          }
          getContent() { return this.content; }
        },
        ToolBar: class {},
        DistrictLayer: { Country: DistrictLayer, World: DistrictLayer }
      };
    });

    const home = `${base}/travel-map/`;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('https://**/*', route => route.abort());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(home);
    const start = page.getByRole('navigation', { name: '首页浏览入口' });
    const mapLink = start.getByRole('link', { name: /^看看去过哪里/ });
    const journalsLink = start.getByRole('link', { name: /^翻开景点手记/ });
    const discoverLink = start.getByRole('link', { name: /^寻找下一站/ });
    assert.equal(await start.getByRole('link').count(), 3);
    assert.match(await page.locator('.hero-intro').textContent(), /这里记录我去过的城市和景点/);
    await page.locator('#city-search').fill('宣城');
    await page.locator('#year-filter').selectOption('2026');
    await page.locator('#location-filter').selectOption('country:中国');
    await page.locator('.map-switch-button[data-view="province"]').click();
    await mapLink.press('Enter');
    await page.waitForURL(`${home}#map-section`);
    await page.waitForFunction(() => document.activeElement.id === 'map-section');
    assert.equal(await page.locator('#city-search').inputValue(), '宣城');
    assert.equal(await page.locator('#year-filter').inputValue(), '2026');
    assert.equal(await page.locator('#location-filter').inputValue(), 'country:中国');
    assert.equal(await page.locator('.map-switch-button.active').getAttribute('data-view'), 'province');
    await page.goBack();
    await page.waitForURL(home);
    await page.waitForFunction(() => document.activeElement.id === 'home-start-map');
    await page.goForward();
    await page.waitForURL(`${home}#map-section`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await mapLink.click();
    await page.waitForFunction(() => document.activeElement.id === 'map-section' && window.scrollY > 0);

    await page.goto(`${home}#wishlist-panel`);
    assert.equal(await page.locator('#travel-map').getAttribute('data-map-mode'), 'wishlist');
    await page.locator('.desktop-nav [data-scroll-target="#map-section"]').click();
    assert.equal(await page.locator('#travel-map').getAttribute('data-map-mode'), 'journeys');
    await page.goBack();
    assert.equal(await page.locator('#travel-map').getAttribute('data-map-mode'), 'wishlist');
    await page.goto(`${home}index.html#map-section`);
    await page.waitForFunction(() => document.querySelector('#filter-summary').textContent.includes('座城市'));
    assert.equal(await page.locator('#travel-map').getAttribute('data-map-mode'), 'journeys');
    await page.waitForFunction(() => {
      const map = document.querySelector('#map-section').getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      return map.top >= header.bottom && map.top <= header.bottom + 24;
    });

    await page.goto(home);
    await page.evaluate(() => window.scrollTo(0, 36));
    await journalsLink.press('Enter');
    await page.waitForURL(`${home}journals.html`);
    assert.equal(await page.locator('#journal-list-title').textContent(), '公开手记');
    await page.goBack();
    await page.waitForFunction(() => window.scrollY === 36 && document.activeElement.id === 'home-start-journals');
    await discoverLink.click();
    await page.waitForURL(`${home}discover.html`);
    assert(await page.locator('#discover-form').isVisible());
    assert(await page.locator('#comparison').isHidden());
    assert(await page.locator('#mode-city').isVisible());
    await page.goBack();
    await page.waitForFunction(() => document.activeElement.id === 'home-start-discover');

    await page.evaluate(() => {
      document.activeElement.blur();
      window.scrollTo(0, 0);
    });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const cards = await start.getByRole('link').evaluateAll(links => links.map(link => {
        const { top, height } = link.getBoundingClientRect();
        return { top, height };
      }));
      assert(cards.every(({ height }) => height >= 44));
      assert.equal(new Set(cards.map(({ top }) => top)).size, width < 768 ? 3 : 1);
      if (width < 768) assert(await page.locator('.mobile-dock').isVisible());
      if (process.env.TRAVEL_HOME_START_QA && [1440, 390].includes(width)) {
        await page.screenshot({ path: path.join(process.env.TRAVEL_HOME_START_QA, `home-${width}.png`) });
      }
    }

    const slowMapPage = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    await slowMapPage.route('https://**/*', route => route.abort());
    let releaseMap;
    const loadMap = new Promise(resolve => { releaseMap = resolve; });
    await slowMapPage.route('https://webapi.amap.com/maps?*', async route => {
      await loadMap;
      await route.abort();
    });
    try {
      await slowMapPage.goto(home, { waitUntil: 'domcontentloaded' });
      await slowMapPage.locator('#home-start-map').click();
      await slowMapPage.waitForURL(`${home}#map-section`);
      await slowMapPage.getByText('正在载入高德旅行地图…').waitFor();
      assert(await slowMapPage.locator('#city-search').isVisible());
      assert.equal(await slowMapPage.getByRole('button', { name: '旅程足迹', pressed: true }).count(), 1);
      releaseMap();
      await slowMapPage.getByText(/下方时间线仍可继续浏览/).waitFor();
      assert.equal(await slowMapPage.locator('#world-map').isVisible(), false);
      assert(await slowMapPage.locator('#timeline .city-card').count());
    } finally {
      releaseMap();
      await slowMapPage.close();
    }

    assert.deepEqual(errors, []);
    console.log('Home start checks passed: navigation, focus and scroll on return, existing filters and wishes, map loading and failure, and responsive layout.');
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
