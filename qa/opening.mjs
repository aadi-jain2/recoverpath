// Run from the project root with a local static server. See README.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:3000/';
const engines = { chromium, webkit, firefox };
const viewports = [[320, 640], [360, 800], [375, 812], [390, 844], [430, 932],
  [600, 960], [760, 900], [768, 1024], [820, 1180], [966, 800],
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080]];
const issues = [];
await mkdir('qa/screens', { recursive: true });

async function scan(page, state) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  for (const v of violations) {
    issues.push([state, v.id, v.nodes.map(n => n.target.join(' ')), v.nodes[0].failureSummary]);
  }
}

async function checkViewport(browser, name, width, height) {
  const label = name + '-' + width;
  const context = await browser.newContext({
    viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 760,
    isMobile: name !== 'firefox' && width < 760
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5500);
  const by = (selector) => page.locator(selector);
  const capture = (state) => page.screenshot({ path: 'qa/screens/' + label + '-' + state + '.png' });
  page.on('pageerror', e => issues.push([label, e.message]));
  page.on('response', r => { if (r.status() >= 400) issues.push([label, r.url(), r.status()]); });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const signalOverflow = [...document.querySelectorAll('.signals dd')].some(el => el.scrollWidth > el.clientWidth + 1);
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      cropped: rect('.render').bottom > innerHeight || rect('.render').right > innerWidth + 1,
      signalOverflow,
      wrapped: rect('h1').height > parseFloat(getComputedStyle(document.querySelector('h1')).fontSize) * 2.4,
      overlap: rect('.caption').right > rect('.arrows').left + 1
    };
  });
  if (Object.values(layout).some(Boolean)) issues.push([label, layout]);
  if (![1440, 390].includes(width)) return context.close();

  const mobile = width === 390;
  const runAxe = name === 'chromium';
  await capture('home');
  if (runAxe) await scan(page, label);
  await by('#next').click();
  assert.equal(await by('#view-name').innerText(), 'Module');
  await page.keyboard.press('ArrowRight');
  if (await by('#view-name').innerText() === 'Module') {
    // WebKit does not automatically give a mouse-clicked button focus.
    await by('#next').focus();
    await page.keyboard.press('ArrowRight');
  }
  assert.equal(await by('#view-name').innerText(), 'Sensor side');
  await capture('sensor');
  await by('#next').click();
  assert.equal(await by('#view-name').innerText(), 'Chest band');
  const { x, y, width: w, height: h } = await by('.stage').boundingBox();
  await page.mouse.move(x + w * .84, y + h * .44);
  await page.mouse.down();
  await page.mouse.move(x + w * .25, y + h * .44, { steps: 4 });
  await page.mouse.up();
  assert.equal(await by('#view-name').innerText(), 'Module');
  await by('#previous').click();

  if (mobile && name === 'chromium') {
    // Replay a fast finger swipe followed immediately by a gallery button tap.
    const session = await context.newCDPSession(page);
    const touch = (type, clientX) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: clientX ? [{ x: clientX, y: y + h * .38 }] : []
    });
    await touch('touchStart', 316);
    for (let position = 300; position > 60; position -= 15) await touch('touchMove', position);
    await touch('touchEnd');
    assert.equal(await by('#view-name').innerText(), 'Module');
    await by('#next').tap();
    await page.waitForFunction(() => document.getElementById('view-name').textContent === 'Sensor side');
    await by('#next').tap();
    await session.detach();
  }

  if (mobile) {
    await by('.menu-toggle').tap();
    assert.equal(await by('#menu').isVisible(), true);
    await page.keyboard.press('Escape');
    assert.equal(await by('#menu').isVisible(), false);
    await by('.menu-toggle').tap();
  }
  await by('nav [data-dialog="research"]').click();
  await by('#research[open]').waitFor();
  if (runAxe) await scan(page, label + ' research');
  await by('#research [data-dialog="pilot"]').click();
  await by('#pilot[open]').waitFor();
  assert.match(await by('#pilot .primary').getAttribute('href'), /^mailto:aadi\.jain162@gmail\.com\?/);
  await capture('pilot');
  if (runAxe) {
    await scan(page, label + ' pilot');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await by('#copy').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('copied'));
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'aadi.jain162@gmail.com');
  }
  await page.keyboard.press('Escape');
  await by('#pilot').waitFor({ state: 'hidden' });
  await by('.hotspot').click();
  await by('#band[open]').waitFor();
  await capture('band');
  if (runAxe) await scan(page, label + ' band');
  await by('#band .primary').click();
  await page.waitForURL('**/#case');
  await capture('case');
  const original = await by('#heart').getAttribute('d');
  await by('#compare').click();
  assert.equal(await by('#activity').innerText(), 'At rest');
  assert.equal(await by('#audio').innerText(), 'Clear');
  assert.equal(await by('#heart').getAttribute('d'), original);
  assert.equal(await by('#bpm').innerText(), '96');
  await by('[data-day="1"]').click();
  assert.equal(await by('#bpm').innerText(), '74');
  assert.notEqual(await by('#heart').getAttribute('d'), original);
  await by('[data-day="4"]').click();
  assert.equal(await by('#audio').innerText(), 'Obscured');
  await by('.foot [href="#top"]').click();
  await by('.contact').click();
  await by('#pilot[open] .close').click();
  await context.close();
  console.log(label, 'gallery, navigation, dialogs, contact and case passed');
}

for (const name of (process.env.BROWSERS || 'chromium').split(',')) {
  const browser = await engines[name].launch({
    executablePath: name === 'chromium' ? process.env.CHROMIUM_PATH : undefined
  });
  try {
    for (const [width, height] of viewports) {
      try {
        await checkViewport(browser, name, width, height);
      } catch (e) {
        issues.push([name, width, e.message.slice(0, 480), e.stack.split('\n').find(l => l.includes('opening.mjs'))]);
      }
    }
    const noScript = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await noScript.goto(base);
    assert.ok(await noScript.locator('.render').first().evaluate(el => el.naturalWidth > 0));
    assert.ok(await noScript.locator('.contact').getAttribute('href').then(h => h.startsWith('mailto:')));
    console.log(name, viewports.length, 'sizes checked plus no-script fallback');
  } finally {
    await browser.close();
  }
}
if (issues.length) {
  console.error(JSON.stringify(issues, null, 2));
  process.exitCode = 1;
}
