const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };

(async () => {
  const server = http.createServer(async (request, response) => {
    const target = path.resolve(root, `.${decodeURIComponent(new URL(request.url, 'http://localhost').pathname)}`);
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
    const legacyBoundaryRequests = [];
    const fallbackRequests = [];
    page.on('request', request => { if(request.url().includes('japan-visited-prefectures')) legacyBoundaryRequests.push(request.url()); });
    page.on('request', request => {
      if (request.url().includes('leaflet@')) fallbackRequests.push(request.url());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/assets/vendor/supabase-js/2.57.4/supabase.js', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: ''
    }));
    const dataSource = await fs.readFile(path.join(root, 'assets/data.js'), 'utf8');
    await page.route('**/assets/data.js?*', route => route.fulfill({
      contentType: 'text/javascript',
      body: `${dataSource}\nwindow.TRAVEL_DATA.journeys.forEach(journey => { journey.staticOnly = true; });`
    }));
    await page.addInitScript(() => {
      class FakeMap {
        constructor(id) {
          this.container = document.getElementById(id);
        }
        add() {}
        addControl() {}
        resize() {}
        setFitView(markers) {
          this.lastFitCount = markers.length;
          this.container.dataset.fitCount=String(markers.length);
        }
      }
      class FakeMarker {
        constructor(options) {
          this.options = options;
          this.element = options.content;
          this.map = null;
        }
        setMap(map) {
          this.element.remove();
          this.map = map;
          if (map) map.container.append(this.element);
        }
        getElement() { return this.element; }
        getContent() { return this.element; }
      }
      class FakeDistrictCountry {
        static instances = [];
        constructor(options) {
          this.options = options;
          this.visible = options.visible !== false;
          FakeDistrictCountry.instances.push(this);
        }
        setStyles(styles) { this.styles = styles; }
        show() { this.visible = true; }
        hide() { this.visible = false; }
        on(type, handler) { (this.handlers ||= {})[type] = handler; }
      }
      class FakeDistrictWorld extends FakeDistrictCountry {
        constructor(options) {
          super(options);
          this.world = true;
        }
      }
      window.__districtLayers = FakeDistrictCountry.instances;
      window.AMap = {
        Map: FakeMap,
        Marker: FakeMarker,
        ToolBar: class {},
        DistrictLayer: { Country: FakeDistrictCountry, World: FakeDistrictWorld }
      };
    });

    const contentSource = await fs.readFile(path.join(root, 'assets/content.js'), 'utf8');
    await page.route('**/assets/content.js?*', route => route.fulfill({
      contentType: 'text/javascript',
      body: `${contentSource}\nwindow.TRAVEL_CONTENT.ready = new Promise(resolve => { window.__finishContent = resolve; });`
    }));
    await page.goto(`${base}/index.html?qa=site-browser#map`);
    for (const [alias, id] of [['map', 'map-section'], ['journeys', 'journey-archive']]) {
      if (alias === 'journeys') await page.evaluate(() => { location.hash = 'journeys'; });
      await page.waitForFunction(id => {
        const top = document.getElementById(id).getBoundingClientRect().top;
        return location.hash === `#${id}` && document.body.dataset.currentSection === id
          && top >= 0 && top < 140;
      }, id);
      assert.equal(new URL(page.url()).searchParams.get('qa'), 'site-browser');
    }

    assert.equal(await page.locator('#overview-photo-count').textContent(), '—');
    await page.evaluate(() => window.__finishContent());
    await page.waitForFunction(() => {
      const top = document.querySelector('#journey-archive').getBoundingClientRect().top;
      return document.querySelector('#overview-photo-count').textContent !== '—' && top >= 0 && top < 140;
    });
    await page.unroute('**/assets/content.js?*');

    await page.goto(`${base}/index.html?qa=site-browser`, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.cinema-slide img[src]').count(), 0, 'offscreen cinema does not preload a frame');
    assert.equal(await page.locator('#cinema-filmstrip img').count(), 0, 'offscreen filmstrip does not create image requests');
    assert.equal(await page.locator('.amap-marker-button').count(), 59);
    assert.deepEqual(await page.locator('.map-switch-button').allTextContents(), ['旅程足迹', '中国细节']);
    assert.equal(await page.getByRole('button', { name: '旅程足迹', pressed: true }).count(), 1);
    assert.match(await page.locator('#map-primary-label').innerText(), /已点亮 20 个省级地区 · 3 个海外国家/);
    assert.equal(await page.locator('#china-map').getAttribute('data-fit-count'), '59');
    assert.equal(await page.locator('#world-map').isVisible(), false);
    assert.deepEqual(fallbackRequests, []);
    assert.equal(await page.title(), 'Sehuri 的旅行足迹｜59 座城市与旅行记忆');
    assert.equal(await page.locator('.site-menu').isVisible(),false);
    assert(await page.locator('.hero').evaluate(el=>el.offsetHeight<420));
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(255, 255, 255)');
    assert.equal(await page.locator('.site-background').count(),0);
    assert.equal(await page.locator('#ratings').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    const recentDates=await page.locator('#recent-visit-list time').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('datetime')));
    assert.deepEqual(recentDates,[...recentDates].sort().reverse());
    assert.equal(recentDates.length,5);
    assert.equal(recentDates[0], '2026-11-07');
    await page.locator('.amap-marker-button[data-city="宣城"]').click();
    await page.locator('#preview-open').click();
    assert.equal(await page.locator('#dialog-title').innerText(), '宣城');
    assert.match(await page.locator('#dialog-description').innerText(), /11 月 7 日.*11 月 8 日.*宁国.*皖南川藏线/);
    assert.match(await page.locator('#city-related-journeys').innerText(), /2026 宣城/);
    await page.locator('#dialog-close').click();
    await page.locator('#preview-close').click();
    await page.locator('.amap-marker-button[data-city="重庆"]').click();
    assert.equal(await page.locator('#preview-city').innerText(), '重庆');
    assert.match(await page.locator('#preview-meta').innerText(), /2026\.10\.21/);
    await page.locator('#preview-open').click();
    assert.equal(await page.locator('#dialog-title').innerText(), '重庆');
    assert.equal(await page.title(), '重庆｜Sehuri 的旅行足迹');
    assert.equal(await page.locator('#city-visit-total').innerText(), '1 次');
    assert.match(await page.locator('#dialog-description').innerText(), /10 月 21 日.*10 月 22 日/);
    assert.match(await page.locator('#city-related-journeys').innerText(), /2026 重庆之行/);
    await page.locator('#dialog-close').click();
    await page.waitForFunction(() => document.title === 'Sehuri 的旅行足迹｜59 座城市与旅行记忆');
    await page.locator('#preview-close').click();
    await page.locator('.amap-marker-button[data-city="新加坡"]').click();
    assert.equal(await page.getByRole('button', { name: '旅程足迹', pressed: true }).count(), 1);
    assert.equal(await page.locator('#china-map').getAttribute('data-fit-count'), '1');
    assert.equal(await page.locator('#preview-city').innerText(),'新加坡');
    assert.match(await page.locator('#preview-meta').innerText(),/2026\.10\.01/);
    assert.equal(await page.locator('#city-dialog').isVisible(),false);
    await page.locator('#preview-open').click();
    assert.equal(await page.locator('#dialog-title').innerText(),'新加坡');
    assert.match(page.url(),/visit=2026-10-01/);
    await page.locator('#dialog-close').click();
    await page.locator('#preview-close').click();
    await page.locator('#map-fullscreen').click();
    assert.equal(await page.locator('#map-fullscreen').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#map-fullscreen').getAttribute('aria-pressed'),'false');
    await page.locator('#city-search').fill('不存在的城市');
    assert(await page.locator('#map-empty-state').isVisible());
    assert.equal(await page.locator('.amap-marker-button').count(),0);
    await page.locator('#clear-filters').click();
    assert.equal(await page.locator('#map-empty-state').isVisible(),false);
    await page.locator('.map-switch-button[data-view="china"]').click();
    assert.equal(await page.locator('#china-map').getAttribute('data-fit-count'),'56');
    assert.equal(await page.locator('.map-switch-button[data-view="province"]').count(), 1);
    await page.locator('.map-switch-button[data-view="province"]').click();
    assert.equal(await page.locator('.map-switch-button[data-view="province"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.map-switch-button[data-view="province"]').innerText(), '旅程足迹');
    assert.match(await page.locator('#map-primary-label').innerText(), /已点亮 20 个省级地区 · 3 个海外国家/);
    assert.equal(await page.evaluate(() => window.__districtLayers.find(layer => layer.options.SOC === 'CHN' && layer.options.depth === 1).styles.fill({NAME_CHN:'重庆市'})), 'rgba(50, 104, 232, .28)');
    await page.locator('#location-filter').selectOption('region:中国 · 西南');
    assert.equal(await page.locator('.amap-marker-button').count(), 1);
    assert.equal(await page.locator('#timeline .city-card').count(), 1);
    assert.match(await page.locator('#map-primary-label').innerText(), /1 个省级地区 · 0 个海外国家/);
    await page.locator('#clear-filters').click();
    assert.match(await page.locator('#china-map').getAttribute('aria-label'), /海外按国家/);
    assert.deepEqual(await page.evaluate(() => {
      const layers = window.__districtLayers;
      const chinese = layers.find(layer => layer.options.SOC === 'CHN' && layer.options.depth === 1);
      const overseas = layers.find(layer => layer.world);
      return [chinese.visible, overseas.visible,
        ...['JPN','SGP','IDN','CHN','USA'].map(SOC=>overseas.styles.fill({SOC})),
        chinese.styles.fill({ NAME_CHN: '江苏省' }),
        chinese.styles.fill({ NAME_CHN: '广西壮族自治区' })];
    }), [true, true, ...Array(3).fill('rgba(50, 104, 232, .28)'), ...Array(2).fill('rgba(255, 255, 255, 0)'), 'rgba(50, 104, 232, .28)', 'rgba(255, 255, 255, 0)']);
    await page.evaluate(()=>window.__districtLayers.find(layer=>layer.world).handlers.click({properties:{SOC:'IDN'}}));
    assert.match(await page.locator('#map-interaction-hint').innerText(), /印度尼西亚 · 已到访：雅加达、泗水/);
    await page.locator('#location-filter').selectOption('country:新加坡');
    assert.match(await page.locator('#map-primary-label').innerText(), /0 个省级地区 · 1 个海外国家/);
    assert.deepEqual(await page.evaluate(()=>['JPN','SGP','IDN'].map(SOC=>window.__districtLayers.find(layer=>layer.world).styles.fill({SOC}))), ['rgba(255, 255, 255, 0)','rgba(50, 104, 232, .28)','rgba(255, 255, 255, 0)']);
    await page.locator('#clear-filters').click();
    await page.locator('.map-switch-button[data-view="china"]').click();
    assert.equal(await page.evaluate(() => window.__districtLayers.find(layer=>layer.world).visible), false);
    assert.deepEqual(legacyBoundaryRequests, []);
    assert.equal(await page.locator('.amap-wishlist-marker-button').count(), 0);
    assert(Number((await page.locator('#stat-travel-days').innerText()).replace(/,/g, '')) >= 4813);
    assert.match(await page.locator('#stat-trip-count').innerText(), /首站日照.*2013年7月9日.*今天/);
    assert.equal(await page.locator('#stat-distance').innerText(), '50,000');
    assert.equal(await page.locator('#stat-province-count').innerText(), '20');
    assert.equal(await page.locator('#stat-country-count').innerText(), '4');
    assert.equal(await page.locator('#stat-photo-count').innerText(), '67');
    assert.equal(await page.locator('.month-heat-cell').count(), 12);
    assert.equal(await page.locator('.journey-card').count(), 9);
    assert.equal(await page.locator('.journey-card:visible').count(),1);
    await page.locator('#journeys-expand').click();
    const journeyCardsText = await page.locator('#journey-card-grid').innerText();
    assert.match(journeyCardsText, /2026 浙东山海之旅/s);
    assert.match(journeyCardsText, /2026 日本关西关东之旅/s);
    assert.match(journeyCardsText, /2025 齐鲁与东北冰雪之旅/s);
    assert.match(journeyCardsText, /2025 江南新春之旅/s);
    assert.match(journeyCardsText, /2025 港深双城之旅/s);
    assert.match(journeyCardsText, /2025 厦门实习/s);
    assert.match(journeyCardsText, /46 天 · 6 座城市/);
    assert.match(await page.locator('.journey-card').first().getAttribute('href'), /journey\.html\?slug=2026-xuancheng/);
    assert.match(await page.locator('.journey-card').first().innerText(), /2 天 · 1 座城市 · 0 张照片/);
    assert.match(await page.locator('.journey-card').first().innerText(), /照片尚未整理/);
    assert.equal(await page.locator('.memory-rewind-card').count(), 5);
    assert.notEqual(await page.locator('#memory-random-city').innerText(), '—');
    assert.match(await page.locator('#memory-journey-title').innerText(), /宣城/);
    assert.match(await page.locator('#memory-journey-days').innerText(), /\d+\s*天/);
    await page.locator('.memory-extra summary').click();
    const randomCityBefore = await page.locator('#memory-random-city').innerText();
    await page.locator('#memory-random-refresh').click();
    assert.notEqual(await page.locator('#memory-random-city').innerText(), randomCityBefore);

    await page.locator('[data-stat-detail="provinces"]').click();
    assert.equal(await page.locator('#stats-dialog-title').innerText(), '省级地区覆盖');
    assert.equal(await page.locator('.coverage-detail-card').count(), 20);
    assert.equal(await page.locator('.stats-detail-pill.is-muted').count(), 14);
    await page.locator('#stats-dialog-close').click();

    await page.locator('[data-stat-detail="countries"]').click();
    assert.equal(await page.locator('.country-detail-card').count(), 4);
    assert.match(await page.locator('.country-detail-card').first().innerText(), /中国/);
    await page.locator('#stats-dialog-close').click();

    await page.locator('[data-stat-detail="repeats"]').click();
    assert.equal(await page.locator('.repeat-detail-card').count(),1);
    assert.match(await page.locator('.repeat-detail-card').innerText(),/雅加达/);
    await page.locator('#stats-dialog-close').click();

    await page.locator('[data-stat-detail="photos"]').first().click();
    assert.equal(await page.locator('.photo-archive-card').count(), 67);
    await page.locator('#photo-wall-city').selectOption('东京');
    assert(await page.locator('.photo-archive-card:visible').count() < 67);
    assert.equal(await page.locator('.photo-archive-card:visible').first().getAttribute('data-city'), '东京');
    await page.locator('#photo-wall-city').selectOption('');
    assert.match(await page.locator('.photo-archive-card figcaption').first().innerText(), /东京.*到访/s);
    const wallPhoto = page.locator('.photo-archive-card button').first();
    const wallOriginal = await wallPhoto.locator('img').evaluate(image => new URL(image.dataset.photoOriginal, document.baseURI).href);
    const rejectWallOriginal = url => url.href === wallOriginal;
    await page.route(rejectWallOriginal, route => route.fulfill({ status: 404 }));
    await wallPhoto.click();
    await page.locator('#lightbox').waitFor({ state: 'visible' });
    const wallLarge = page.locator('#lightbox-image');
    await wallLarge.evaluate(image => image.decode());
    assert.match(await wallLarge.evaluate(image => image.currentSrc), /\/photos\/previews\/v1\//);
    await page.locator('#lightbox-close').click();
    await page.unroute(rejectWallOriginal);
    await page.locator('#stats-dialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#stats-dialog-title').innerText(), '全部旅行照片');
    await page.waitForFunction(() => document.querySelector('.photo-archive-card button') === document.activeElement);
    await page.locator('#stats-dialog-close').click();

    await page.locator('#photo-cinema').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('#cinema-shuffle').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#site-bgm').count(),0,'unavailable music is not rendered');
    assert.equal(await page.locator('#cinema-filmstrip .cinema-thumb').count(), 67);
    const shuffledPhotos = await page.locator('#cinema-filmstrip .cinema-thumb img').evaluateAll(images => images.map(image => image.src));
    assert.equal(new Set(shuffledPhotos).size, 67);
    await page.locator('#cinema-filmstrip .cinema-thumb').last().click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('67 / 67'));
    const lastPhoto = await page.locator('#cinema-filmstrip .cinema-thumb[aria-current="true"] img').getAttribute('src');
    await page.locator('#cinema-next').click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('01 / 67'));
    assert.notEqual(await page.locator('#cinema-filmstrip .cinema-thumb[aria-current="true"] img').getAttribute('src'), lastPhoto);
    await page.locator('#cinema-shuffle').click();
    assert.equal(await page.locator('#cinema-shuffle').getAttribute('aria-pressed'), 'false');
    await page.locator('[data-cinema-mode="all"]').click();
    const orderedPhotos = await page.locator('#cinema-filmstrip .cinema-thumb img').evaluateAll(images => images.map(image => image.src));
    assert.notDeepEqual(shuffledPhotos, orderedPhotos);
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('01 / 67'));
    assert.equal(await page.locator('#cinema-filmstrip .cinema-thumb').count(), 67);
    await page.locator('#cinema-filmstrip .cinema-thumb').nth(2).click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('03 / 67'));
    assert.equal(await page.locator('#cinema-progress').getAttribute('value'), '3');
    assert.equal(await page.locator('#cinema-filmstrip .cinema-thumb[aria-current="true"]').count(), 1);
    await page.locator('[data-cinema-mode="city"]').click();
    await page.locator('#cinema-city-select').selectOption('东京');
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('01 / 7'));
    assert.equal(await page.locator('#cinema-filmstrip .cinema-thumb').count(), 7);
    assert.equal(await page.locator('#cinema-city').innerText(), '东京');
    await page.locator('[data-cinema-mode="journey"]').click();
    await page.waitForFunction(() => document.querySelector('#cinema-city').textContent === '大阪');
    assert.match(await page.locator('#cinema-context').innerText(), /日本关西关东之旅/);
    const kyotoThumb = page.locator('#cinema-filmstrip .cinema-thumb[aria-label*="京都"]').first();
    await kyotoThumb.click();
    await page.waitForFunction(() => document.querySelector('#cinema-city').textContent === '京都');
    assert.equal(await page.locator('#cinema-chapter').getAttribute('aria-hidden'), 'false');
    await page.locator('[data-cinema-mode="all"]').click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('01 / 67'));
    await page.locator('#cinema-next').click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('02 / 67'));
    await page.locator('#cinema-prev').click();
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('01 / 67'));
    await page.locator('#cinema-play').click();
    assert.equal(await page.locator('#cinema-play').getAttribute('aria-pressed'), 'true');
    await page.waitForFunction(() => document.querySelector('#cinema-count').textContent.startsWith('02 / 67'), null, { timeout: 15000 });
    await page.locator('#cinema-play').click();
    assert.equal(await page.locator('#cinema-play').getAttribute('aria-pressed'), 'false');
    await page.locator('#cinema-wall').click();
    assert(await page.locator('#stats-dialog').isVisible());
    await page.locator('.photo-wall-toolbar button').click();
    assert.equal(await page.locator('[data-cinema-mode="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#cinema-play').getAttribute('aria-pressed'), 'true');
    await page.locator('#cinema-play').click();

    await page.locator('#timeline .city-card[aria-label^="查看东京"]').click();
    assert.equal(await page.locator('#city-visit-total').innerText(), '1 次');
    assert.equal(await page.locator('#city-related-journeys a').count(), 1);
    assert.match(await page.locator('#city-related-journeys a').innerText(), /2026 日本关西关东之旅/);
    await page.locator('#photo-grid button').first().click();
    assert(await page.locator('#lightbox').evaluate(el => el.matches(':modal')));
    assert(await page.locator('#city-dialog').evaluate(el => el.open));
    await page.keyboard.press('Escape');
    assert(!(await page.locator('#lightbox').evaluate(el => el.open)));
    assert(await page.locator('#city-dialog').evaluate(el => el.open));
    await page.locator('#photo-grid button').first().click();
    await page.locator('#lightbox-close').click();
    assert(await page.locator('#city-dialog').evaluate(el => el.open));
    await page.locator('#dialog-close').click();

    await page.locator('#location-filter').selectOption('country:印度尼西亚');
    assert.equal(await page.locator('.amap-marker-button').count(),2);
    assert.equal(await page.locator('#timeline .city-card').count(),3);
    assert.match(await page.locator('#timeline .city-card').filter({hasText:'泗水'}).textContent(),/7\.38°S/);
    await page.locator('#timeline .city-card[aria-label="查看雅加达2026-10-04旅行详情"]').click();
    assert.equal(await page.locator('#city-visit-total').innerText(),'2 次');
    assert.match(await page.locator('#dialog-date').innerText(),/2026年10月4日/);
    assert.match(await page.locator('#city-related-journeys').innerText(),/新加坡与印尼/);
    assert(!(await page.locator('.city-attraction-entry').isVisible()));
    await page.locator('#dialog-close').click();
    await page.locator('#clear-filters').click();

    await page.locator('#year-filter').selectOption('2026');
    await page.locator('.map-switch-button[data-view="province"]').click();
    assert.deepEqual(await page.evaluate(() => ['JPN','SGP','IDN'].map(SOC=>window.__districtLayers.find(layer=>layer.world).styles.fill({SOC}))), Array(3).fill('rgba(50, 104, 232, .28)'));
    assert.deepEqual(await page.evaluate(() => {
      const chinese = window.__districtLayers.find(layer => layer.options.SOC === 'CHN' && layer.options.depth === 1);
      return [chinese.styles.fill({ NAME_CHN: '江苏省' }), chinese.styles.fill({ NAME_CHN: '浙江省' })];
    }), ['rgba(255, 255, 255, 0)', 'rgba(50, 104, 232, .28)']);
    await page.locator('.map-switch-button[data-view="china"]').click();
    assert.equal(await page.locator('.amap-marker-button').count(), 17);
    assert.equal(await page.locator('#timeline .city-card').count(), 18);
    assert.equal(await page.locator('#city-count').innerText(), '59');
    assert.equal(await page.locator('#route-city-count').innerText(), '18');
    assert.equal(await page.title(), 'Sehuri 的旅行足迹｜59 座城市与旅行记忆', 'filters must not change the total in the title');
    assert.match(await page.locator('#map-interaction-hint').innerText(), /筛选后的 17 座城市/);
    assert.equal(await page.locator('.extreme-card').count(), 4);
    assert(await page.locator('#clear-filters').isVisible());

    await page.locator('#clear-filters').click();
    assert.equal(await page.locator('.amap-marker-button').count(), 59);
    assert.equal(await page.locator('#city-count').innerText(), '59');
    assert(!(await page.locator('#clear-filters').isVisible()));

    await page.locator('[data-home-tab-target="wishlist"]:visible').first().click();
    assert.equal(await page.locator('.amap-wishlist-marker-button').count(), 27);
    for (const name of ['广东 · 广州', '新加坡', '印度尼西亚 · 布罗莫火山与雅加达']) {
      assert.equal(await page.locator(`.wish-card[data-destination="${name}"]`).count(), 0);
      assert.equal(await page.locator(`.amap-wishlist-marker-button[data-destination="${name}"]`).count(), 0);
    }
    assert.equal(await page.locator('.amap-marker-button').count(), 0);
    assert.equal(await page.locator('.wish-priority-group').count(), 3);
    assert.match(await page.locator('.wish-priority-board').innerText(), /最想去 · 优先计划.*很想去 · 等待合适时机.*有机会去 · 慢慢收藏/s);
    assert.equal(await page.locator('.wish-card[data-priority="3"]').count(), 2);
    assert.equal(await page.locator('.wish-card[data-priority="2"]').count(), 19);
    assert.equal(await page.locator('.wish-card[data-priority="1"]').count(), 6);
    assert.equal(await page.locator('.amap-wishlist-marker-button[data-priority="3"]').count(), 2);
    assert.equal(await page.locator('.amap-wishlist-marker-button[data-priority="2"]').count(), 19);
    assert.equal(await page.locator('.amap-wishlist-marker-button[data-priority="1"]').count(), 6);
    assert.equal(await page.locator('#map-title').innerText(), '把愿望放到地图上');
    assert.match(await page.locator('#map-interaction-hint').innerText(), /光点越大代表越想去/);
    assert(await page.locator('.wishlist-map-link').isVisible());

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator('#year-filter').isVisible(),false);
    await page.locator('#filter-more').click();
    assert(await page.locator('#year-filter').isVisible());
    assert(await page.locator('#location-filter').isVisible());
    await page.locator('#filter-more').click();
    assert.equal(await page.locator('.mobile-dock a').count(),4);
    assert(await page.locator('.mobile-dock').isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.locator('[data-home-tab-target="journeys"]:visible').first().click();
    assert.equal(await page.locator('.year-toggle[aria-expanded="true"]').count(),1);
    await page.locator('#cinema-wall').click();
    assert.equal(await page.locator('.photo-archive-grid').evaluate(el => getComputedStyle(el).columnCount), '1');
    assert(await page.locator('#stats-dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.locator('#stats-dialog .dialog-close').click();
    const firstYearToggle = page.locator('.year-toggle').first();
    const controlledId = await firstYearToggle.getAttribute('aria-controls');
    await firstYearToggle.click();
    assert.equal(await firstYearToggle.getAttribute('aria-expanded'), 'false');
    assert(await page.locator(`#${controlledId}`).isHidden());
    await firstYearToggle.click();
    assert.equal(await firstYearToggle.getAttribute('aria-expanded'), 'true');
    assert(await page.locator(`#${controlledId}`).isVisible());

    await page.evaluate(() => localStorage.setItem('sehuri.travelWishlist.v1', JSON.stringify([{
      name: '江苏省 · 昆山市', icon: '签', desc: '随机旅行候选', guide: '测试愿望',
      country: '中国', coord: [120.98, 31.38], coordinateSystem: 'GCJ-02', mapLabel: '昆山市'
    }])));
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('#wishlist-count').innerText(), '28');
    await page.locator('[data-home-tab-target="wishlist"]:visible').first().click();
    assert.equal(await page.locator('.amap-wishlist-marker-button').count(), 28);
    assert(await page.locator('[data-destination="江苏省 · 昆山市"]').count());
    assert.equal(await page.locator('.wish-priority-group').count(), 3);
    assert.equal(await page.locator('.wish-card[data-priority="1"]').count(), 7);
    assert.equal(await page.locator('[data-destination="江苏省 · 昆山市"][data-priority="1"]').count(), 1);

    await page.route('**/assets/data.js*', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: `${dataSource}\nwindow.TRAVEL_DATA.guideDocuments = [
        { placeType: 'visited', placeName: '日照', title: '日照海滨攻略', fileType: 'pdf', fileUrl: 'https://example.com/rizhao-guide.pdf' },
        { placeType: 'wishlist', placeName: '法国', title: '法国自由行', fileType: 'html', fileUrl: 'https://dbmuozbkzkxgigblsgmz.supabase.co/storage/v1/object/public/travel-guides/wishlist/test-guide.html' }
      ];
      window.TRAVEL_DATA.visits.push({ ...window.TRAVEL_DATA.visits.find((visit) => visit.name === '南京'), date: '2026-10-08' });`
    }));
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('#timeline .city-card').count(), 61);
    assert.equal(await page.locator('.amap-marker-button').count(), 59);
    assert.equal(await page.locator('#city-count').innerText(), '59');
    assert.equal(await page.locator('#route-city-count').innerText(), '61');
    assert.equal(await page.title(), 'Sehuri 的旅行足迹｜59 座城市与旅行记忆', 'repeat arrivals must not increase the city count');
    assert.match(await page.locator('#filter-summary').innerText(), /61 次到访 · 59 座城市/);
    assert.equal(await page.locator('#stat-repeat-city').innerText(), '南京、雅加达');
    assert.match(await page.locator('#stat-repeat-count').innerText(), /到访 2 次/);
    await page.locator('.memory-extra summary').click();
    assert.equal(await page.locator('#memory-return-city').innerText(), '南京');
    assert.equal(await page.locator('#memory-return-count').innerText(), '2 次');
    assert.match(await page.locator('#memory-return-comparison').innerText(), /2023 年第一次来到南京.*2026 年再次回到这里/s);
    await page.locator('[data-stat-detail="repeats"]').click();
    assert.equal(await page.locator('.repeat-detail-card').count(), 2);
    assert.match(await page.locator('.repeat-detail-card').filter({hasText:'南京'}).innerText(), /2023-09-17.*2026-10-08/s);
    await page.locator('#stats-dialog-close').click();
    await page.locator('#timeline .city-card[aria-label="查看南京2026-10-08旅行详情"]').click();
    assert.match(await page.locator('#dialog-date').innerText(), /2026年10月8日/);
    assert.match(await page.locator('#dialog-description').innerText(), /六朝古都/);
    await page.locator('#dialog-close').click();
    await page.locator('#year-2013 .year-toggle').click();
    await page.locator('#timeline .city-card[aria-label^="查看日照"]').click();
    const visitedGuide = page.locator('#city-guide-documents a');
    assert.equal(await visitedGuide.innerText(), 'PDF\n日照海滨攻略\n↗');
    assert.equal(await visitedGuide.getAttribute('href'), 'https://example.com/rizhao-guide.pdf');
    await page.locator('#dialog-close').click();
    await page.locator('[data-home-tab-target="wishlist"]:visible').first().click();
    await page.getByRole('button', { name: '查看法国旅行笔记' }).click();
    const wishlistGuide = page.locator('#wishlist-guide-documents a');
    assert.match(await wishlistGuide.innerText(), /HTML\s+法国自由行/);
    const viewerHref = await wishlistGuide.getAttribute('href');
    const viewerUrl = new URL(viewerHref);
    assert.equal(viewerUrl.pathname, '/guide-viewer.html');
    assert.equal(viewerUrl.searchParams.get('title'), '法国自由行');
    assert.match(viewerUrl.searchParams.get('src'), /\/travel-guides\/wishlist\/test-guide\.html$/);

    await page.route('https://dbmuozbkzkxgigblsgmz.supabase.co/storage/v1/object/public/travel-guides/wishlist/test-guide.html', (route) => route.fulfill({
      contentType: 'text/plain',
      body: '<!doctype html><html><head><meta charset="utf-8"><title>测试</title></head><body><h1>安全阅读器测试攻略</h1></body></html>'
    }));
    await page.goto(viewerHref, { waitUntil: 'networkidle' });
    await page.frameLocator('#guide-frame').getByText('安全阅读器测试攻略').waitFor();
    assert.equal(await page.locator('#viewer-title').innerText(), '法国自由行');

    // Isolated image failures exercise UI states without changing saved photos or backend data.
    await page.goto(`${base}/index.html?city=${encodeURIComponent('东京')}`, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('#dialog-title').innerText(),'东京');
    assert.equal(await page.getByRole('button', { name: '旅程足迹', pressed: true, includeHidden: true }).count(), 1);
    await page.locator('#photo-grid img').first().evaluate(img=>window.TRAVEL_PHOTOS.setImage(img,'/qa-missing-thumbnail.jpg', {loading:'eager'}));
    await page.locator('#photo-grid .photo-unavailable').waitFor({state:'visible'});
    assert(await page.locator('#photo-grid .photo-unavailable').isDisabled());
    await page.locator('#dialog-cover').evaluate(img=>{img.hidden=false;window.TRAVEL_PHOTOS.setImage(img,'/qa-missing-cover.jpg',{loading:'eager'});});
    await page.locator('#dialog-cover-status').waitFor({state:'visible'});
    const brokenPhoto = page.locator('#photo-grid button:not(:disabled)').first();
    const lightboxSources = await brokenPhoto.locator('img').evaluate(img => {
      const original = img.dataset.photoOriginal;
      // The grid may already have decoded a preview into the browser's image cache.
      // Give this failure test fresh URLs so every fallback request reaches the route.
      const variants = window.TRAVEL_PHOTOS.variants(original);
      variants.forEach(variant => {
        const url = new URL(variant.url, document.baseURI);
        url.searchParams.set('failure-test', '1');
        variant.url = url.href;
      });
      return [original, ...variants.map(variant => variant.url)]
        .map(url => new URL(url, document.baseURI).href);
    });
    const rejectLightbox = url => lightboxSources.includes(url.href);
    await page.route(rejectLightbox, route => route.fulfill({ status: 404 }));
    await brokenPhoto.click();
    await page.locator('#lightbox-status').waitFor({state:'visible'});
    await page.unroute(rejectLightbox);
    await page.locator('#lightbox-close').click();
    assert(await page.locator('#city-dialog').isVisible());
    assert(await page.locator('#city-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));

    // A newly added unique city changes the title automatically, not just 57 → 58.
    await page.route('**/assets/data.js*', route => route.fulfill({
      contentType:'text/javascript',
      body:`${dataSource}\nwindow.TRAVEL_DATA.visits.push({name:'测试新城',country:'中国',date:'2026-11-06',coord:[118.8,32.06],desc:'仅用于标题回归测试'});`
    }));
    await page.goto(`${base}/index.html`, {waitUntil:'networkidle'});
    assert.equal(await page.title(), 'Sehuri 的旅行足迹｜60 座城市与旅行记忆');
    assert.equal(await page.locator('#city-count').innerText(), '60');

    assert.deepEqual(errors, []);
    console.log('Homepage browser checks passed: filters, maps, local wishes, mobile navigation, and visited/wishlist guide links.');
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
