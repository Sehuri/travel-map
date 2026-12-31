const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {});
  try {
    for (const width of [390,1440,320,768]) {
      const page = await browser.newPage({viewport:{width,height:850}});
      page.setDefaultTimeout(2500);
      await page.route('https://demo.test/**', r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><span class="mobile-brand-title"></span><main><section hidden id="hundred-cities"></section></main>'}));
      await page.goto('https://demo.test/#hundred-cities');
      for (const file of ['styles','editorial','hundred-cities']) await page.addStyleTag({path:'assets/'+file+'.css'});
      for (const file of ['data','visit-engine','hundred-cities']) await page.addScriptTag({path:'assets/'+file+'.js'});
      await page.evaluate(()=>window.initializeHundredCities({getVisits:()=>TRAVEL_DATA.visits,getJourneys:()=>[],hasPhotos:()=>false}));
      const flags = page.locator('.hundred-cell svg');
      assert.equal(await page.locator('.is-lit.hundred-cell').count(),59);
      assert.deepEqual(await flags.evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.closest('button').dataset.city,n.dataset.code]))),{大阪:'JP',京都:'JP',东京:'JP',镰仓:'JP',新加坡:'SG',雅加达:'ID',泗水:'ID'});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('.hundred-cell')].every(n=>n.scrollWidth<=n.clientWidth+1)));
      const stops = page.locator('.hundred-stops button');
      await stops.first().click();
      await stops.nth(1).click();
      assert.equal(await page.locator('.hundred-stops [aria-expanded=true]').count(),1);
      await stops.nth(1).click();
      assert(await page.locator('#hundred-stop-info').isHidden());
      await page.locator('.hundred-plan-head button').click();
      assert(await stops.first().isHidden());
      await page.locator('[data-filter=pending]').click();
      assert.equal(await flags.count(),0);
      assert.equal(await page.locator('.hundred-cell').count(),41);
      await page.locator('[data-filter=visited]').click();
      assert.equal(await flags.count(),7);
      await flags.first().scrollIntoViewIfNeeded();
      const box = await flags.first().boundingBox();
      await page.mouse.click(box.x+5,box.y+5);
      assert((await page.locator('dialog').innerText()).includes('日本'));
      await page.keyboard.press('Escape');
      await page.locator('[data-city="新加坡"]').press('Enter');
      assert(await page.locator('dialog').isVisible());
      console.log(width,'OK');
      await page.close();
    }
  } finally { await browser.close(); }
})();
