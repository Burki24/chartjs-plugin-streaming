const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {default: config, themeOptions} = require('../docs/.vuepress/config.mjs');

test('development documentation works without a published npm package', () => {
  assert.equal(config.base, '/chartjs-plugin-streaming/');
  assert.equal(themeOptions.editLink.pattern, 'https://github.com/Burki24/chartjs-plugin-streaming/edit/dev/docs/:path');
  const app = {env: {}, options: config, siteData: config};
  const plugins = config.plugins.map(plugin => (typeof plugin === 'function' ? plugin(app) : plugin).name);
  assert.deepEqual(plugins, ['@vuepress/plugin-search', '@vuepress/plugin-redirect']);
  for (const locale of ['/', '/ja/']) {
    const menu = themeOptions.locales[locale].navbar.find(item => item.text === 'Development (dev)');
    assert.ok(menu, `Missing development menu for ${locale}`);
    assert.ok(menu.items.some(item => item.link === 'https://github.com/Burki24/chartjs-plugin-streaming'));
    assert.ok(menu.items.some(item => item.link === 'https://github.com/Burki24/chartjs-plugin-streaming/releases'));
    assert.ok(menu.items.some(item => item.link === `${locale}guide/`));
  }
});

test('documentation examples import an existing generated plugin bundle', () => {
  const source = fs.readFileSync(path.join(__dirname, '../docs/scripts/register.js'), 'utf8');
  const match = source.match(/import StreamingPlugin from '([^']+)'/);
  assert.ok(match);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../docs/scripts', match[1])), match[1]);
});
