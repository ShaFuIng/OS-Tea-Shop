// Optional browser regression suite. Run from the project root with Playwright and Chrome installed.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror',err=>errors.push(err.message));
    const click = selector=>page.locator(selector).first().click();
    const read = selector=>page.locator(selector).textContent();
    await page.goto(pathToFileURL(require('node:path').resolve('index.html')).href);
    await click('#enter');
    await click('#learn');
    for(let n=0;n<4;n++) await click('#advance');
    await click('#explain');
    await click('[data-demo="SJF"]');
    await click('[data-demo="RR"]');
    await click('#apply');
    await page.selectOption('#speed','4');
    await click('#play');
    await page.waitForFunction(()=>document.querySelector('#avg').textContent==='4.33');
    await click('#prev');
    assert.equal(await read('.clock'),'t = 9');
    await click('#reset');
    await click('#edit');
    await page.selectOption('#count','8');
    await click('#shuffle');
    assert.equal(await page.locator('tbody tr').count(),8);
    await page.selectOption('#preset','2');
    await click('#form .primary');
    await click('#next');
    assert.equal(await read('.block'),'Idle');
    await page.keyboard.press('End');
    assert.equal(await read('#avg'),'0.00');
    await click('#edit');
    await page.selectOption('#preset','0');
    await click('#form .primary');
    for(const [mode,avg] of [['FCFS','4.25'],['SJF','4.00'],['RR','5.75']]){
      await click('#modes button:text-is("'+mode+'")');
      await page.keyboard.press('End');
      assert.equal(await read('#avg'),avg);
    }
    await click('#timeline');
    assert.equal(await read('.clock'),'t = 7');
    assert.match(await read('.running'),/P1.*3 \/ 5/);
    assert.deepEqual(await page.locator('[data-ticket]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ticket)),['3','1']);
    await click('#compare');
    assert.equal(await page.locator('.scrollcharts .track').count(),3);
    await click('[data-run="2"]');
    assert.match(await read('.paper'),/5\.75/);
    await click('#close');
    for(const [width,height] of [[1280,600],[1024,768],[390,844],[375,812],[320,700]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(180);
      const size = await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
      console.log(width,height,size);
      assert.ok(size[0]<=width);
      if(width>=1024)assert.ok(size[1]<=height);
    }
    await click('#back');
    await page.waitForURL(pathToFileURL(require('node:path').resolve('index.html')).href+'#enter');
    await page.waitForLoadState('load');
    await page.locator('canvas').waitFor({state:'detached'});
    assert.equal(await page.locator('canvas').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Browser interactions verified');
  } finally { await browser.close(); }
})();

