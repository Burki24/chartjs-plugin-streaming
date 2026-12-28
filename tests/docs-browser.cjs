const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {once} = require('node:events');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('built documentation menus, editor and all live examples work offline', {timeout: 60000}, async () => {
  const root = path.resolve(__dirname, '../dist/docs');
  const base = '/chartjs-plugin-streaming/';
  const mime = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json'};
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (!pathname.startsWith(base)) { response.writeHead(404).end(); return; }
    let file = path.resolve(root, decodeURIComponent(pathname.slice(base.length)));
    if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
    response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(response);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({headless: true,
      executablePath: process.env.STREAMING_BROWSER_EXECUTABLE || undefined});
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    page.setDefaultTimeout(10000);
    const origin = `http://127.0.0.1:${server.address().port}`;
    const errors = [];
    const external = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin !== origin) {
        external.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    for (const locale of ['', 'ja/']) {
      const response = await page.goto(`${origin}${base}${locale}guide/`);
      assert.equal(response.status(), 200);
      await page.waitForFunction(() => !!document.querySelector('#app')?.__vue_app__);
      const menu = page.getByRole('button', {name: 'Development (dev)', exact: true});
      await menu.focus();
      await menu.press('Enter');
      const source = page.locator('.vp-navbar a[href="https://github.com/Burki24/chartjs-plugin-streaming/tree/dev"]');
      await source.waitFor({state: 'visible'});
      assert.ok(await source.isVisible());
      assert.equal(await source.getAttribute('href'), 'https://github.com/Burki24/chartjs-plugin-streaming/tree/dev');
      assert.equal(await page.locator('.vp-navbar a[href="https://github.com/Burki24/chartjs-plugin-streaming/releases"]').getAttribute('href'),
        'https://github.com/Burki24/chartjs-plugin-streaming/releases');
      const edit = await page.locator('.edit-link a').getAttribute('href');
      assert.ok(edit.startsWith('https://github.com/Burki24/chartjs-plugin-streaming/edit/dev/docs/'));
    }
    await page.goto(`${origin}${base}samples/charts/line-horizontal.html`);
    await page.waitForFunction(() => {
      const chart = window.Chart?.Chart.getChart(document.querySelector('.chart-view canvas'));
      return chart && chart.data.datasets.every(dataset => dataset.data.length > 1);
    });
    const sample = await page.evaluate(() => {
      const chart = window.Chart.Chart.getChart(document.querySelector('.chart-view canvas'));
      return {type: chart.scales.x.type, range: chart.scales.x.max - chart.scales.x.min,
        count: chart.data.datasets.length};
    });
    assert.equal(sample.type, 'realtime');
    assert.ok(sample.range > 0);
    assert.equal(sample.count, 2);
    await page.getByRole('button', {name: 'Add Dataset', exact: true}).click();
    await page.waitForFunction(() => window.Chart.Chart.getChart(document.querySelector('.chart-view canvas')).data.datasets.length === 3);
    const editor = page.getByRole('textbox', {name: 'config', exact: true});
    const original = await editor.inputValue();
    assert.ok(original.includes('duration: 20000'));
    await editor.fill(original.replace('duration: 20000', 'duration: 13500'));
    await page.waitForFunction(() => window.Chart.Chart.getChart(document.querySelector('.chart-view canvas'))?.scales.x.options.realtime.duration === 13500);
    await page.getByRole('button', {name: 'Reset', exact: true}).click();
    assert.equal(await editor.inputValue(), original);

    for (const locale of ['', 'ja/']) {
      for (const [section, target] of [['tutorials', 'plainjs/scripts'], ['samples', 'charts/line-horizontal']]) {
        await page.goto(origin + base + locale + section + '/');
        await page.waitForURL(origin + base + locale + section + '/' + target + '.html');
      }
    }
    // Exercise every live example, including the financial UMD integration.
    const docs = path.resolve(__dirname, '../docs');
    const examples = fs.readdirSync(docs, {recursive: true})
      .map(file => file.split(path.sep).join('/'))
      .filter(file => !file.startsWith('.') && file.endsWith('.md') &&
        fs.readFileSync(path.join(docs, file), 'utf8').includes('js chart-editor'));
    assert.ok(examples.length >= 38);
    for (const file of examples) {
      await page.goto(origin + base + file.replace(/\.md$/, '.html'));
      await page.waitForFunction(() => document.querySelector('.chart-editor [role="alert"]') ||
        window.Chart?.Chart.getChart(document.querySelector('.chart-view canvas'))?.scales);
      assert.deepEqual(await page.locator('.chart-editor [role="alert"]').allTextContents(), [], file);
      assert.ok(await page.locator('.chart-editor textarea').isVisible(), file);
      assert.equal(await page.locator('.chart-editor a').getAttribute('href'),
        'https://github.com/Burki24/chartjs-plugin-streaming/blob/dev/docs/' + file);
    }
    assert.deepEqual(external, [], 'documentation requests external resources');
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
