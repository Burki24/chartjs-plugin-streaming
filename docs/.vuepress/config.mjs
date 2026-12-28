import {readFileSync} from 'node:fs';
import {viteBundler} from '@vuepress/bundler-vite';
import {redirectPlugin} from '@vuepress/plugin-redirect';
import {searchPlugin} from '@vuepress/plugin-search';
import {defaultTheme} from '@vuepress/theme-default';
import {defineUserConfig} from 'vuepress';

const redirects = {};
for (const line of readFileSync(new URL('./redirects', import.meta.url), 'utf8').trim().split(/\r?\n/)) {
  const [from, to] = line.split(/\s+/);
  redirects[from] = to;
}

// This unpublished fork has one development site, not npm-versioned documentation.
const BASE = '/chartjs-plugin-streaming/';
const REPO_NAME = 'Burki24/chartjs-plugin-streaming';
const REPO_URL = `https://github.com/${REPO_NAME}`;
const developmentMenu = locale => ({
  text: 'Development (dev)',
  items: [
    {text: 'Documentation', link: `${locale}guide/`},
    {text: 'GitHub', link: REPO_URL},
    {text: 'Source (dev)', link: `${REPO_URL}/tree/dev`},
    {text: 'Releases', link: `${REPO_URL}/releases`}
  ]
});

export const themeOptions = {
  themePlugins: {icon: false},
  editLink: {pattern: REPO_URL + '/edit/dev/docs/:path'},
  logo: '/logo.png',
  contributors: false,
  locales: {
    '/': {
      label: 'English',
      navbar: [
        {text: 'Home', link: '/'},
        {text: 'Guide', link: '/guide/'},
        {text: 'Tutorials', link: '/tutorials/'},
        {text: 'Samples', link: '/samples/'},
        developmentMenu('/')
      ],
      sidebar: {
        '/guide/': [
          '',
          'getting-started',
          'options',
          'data-feed-models',
          'integration',
          'performance',
          'migration'
        ],
        '/tutorials/': [
          {
            text: 'Plain JS',
            items: [
              'plainjs/scripts',
              'plainjs/canvas',
              'plainjs/chart',
              'plainjs/stream',
              'plainjs/delay',
              'plainjs/color'
            ]
          },
          {
            text: 'Angular 2+',
            items: [
              'angular/app',
              'angular/install',
              'angular/import',
              'angular/canvas',
              'angular/chart',
              'angular/stream'
            ]
          },
          {
            text: 'React',
            items: [
              'react/app',
              'react/install',
              'react/chart',
              'react/stream'
            ]
          },
          {
            text: 'Vue',
            items: [
              'vue/app',
              'vue/install',
              'vue/main',
              'vue/chart',
              'vue/stream'
            ]
          }
        ],
        '/samples/': [
          {
            text: 'Charts',
            items: [
              'charts/line-horizontal',
              'charts/line-vertical',
              'charts/bar-horizontal',
              'charts/bar-vertical',
              'charts/mixed-horizontal',
              'charts/mixed-vertical',
              'charts/bubble-horizontal',
              'charts/bubble-vertical'
            ]
          },
          {
            text: 'Integration',
            items: [
              'integration/datalabels',
              'integration/annotation',
              'integration/zoom',
              'integration/financial'
            ]
          },
          {
            text: 'Advanced',
            items: [
              'advanced/interactions',
              'advanced/reverse',
              'advanced/push'
            ]
          }
        ]
      }
    },
    '/ja/': {
      label: '日本語',
      navbar: [
        {text: 'ホーム', link: '/ja/'},
        {text: 'ガイド', link: '/ja/guide/'},
        {text: 'チュートリアル', link: '/ja/tutorials/'},
        {text: 'サンプル', link: '/ja/samples/'},
        developmentMenu('/ja/')
      ],
      sidebar: {
        '/ja/guide/': [
          '',
          'getting-started',
          'options',
          'data-feed-models',
          'integration',
          'performance',
          'migration'
        ],
        '/ja/tutorials/': [
          {
            text: 'プレーン JS',
            items: [
              'plainjs/scripts',
              'plainjs/canvas',
              'plainjs/chart',
              'plainjs/stream',
              'plainjs/delay',
              'plainjs/color'
            ]
          },
          {
            text: 'Angular 2+',
            items: [
              'angular/app',
              'angular/install',
              'angular/import',
              'angular/canvas',
              'angular/chart',
              'angular/stream'
            ]
          },
          {
            text: 'React',
            items: [
              'react/app',
              'react/install',
              'react/chart',
              'react/stream'
            ]
          },
          {
            text: 'Vue',
            items: [
              'vue/app',
              'vue/install',
              'vue/main',
              'vue/chart',
              'vue/stream'
            ]
          }
        ],
        '/ja/samples/': [
          {
            text: 'チャート',
            items: [
              'charts/line-horizontal',
              'charts/line-vertical',
              'charts/bar-horizontal',
              'charts/bar-vertical',
              'charts/mixed-horizontal',
              'charts/mixed-vertical',
              'charts/bubble-horizontal',
              'charts/bubble-vertical'
            ]
          },
          {
            text: '連携',
            items: [
              'integration/datalabels',
              'integration/annotation',
              'integration/zoom',
              'integration/financial'
            ]
          },
          {
            text: 'その他',
            items: [
              'advanced/interactions',
              'advanced/reverse',
              'advanced/push'
            ]
          }
        ]
      }
    }
  }
};

export default defineUserConfig({
  dest: 'dist/docs',
  title: 'chartjs-plugin-streaming',
  base: BASE,
  head: [
    ['link', {rel: 'icon', href: '/logo.png'}]
  ],
  locales: {
    '/': {
      lang: 'en-US',
      description: 'Chart.js plugin for live streaming data'
    },
    '/ja/': {
      lang: 'ja-JP',
      description: 'リアルタイムストリーミングデータ向け Chart.js プラグイン'
    }
  },
  bundler: viteBundler({viteOptions: {ssr: {noExternal: [/^@vuepress\//]}}}),
  plugins: [
    searchPlugin({locales: {'/': {placeholder: 'Search'}, '/ja/': {placeholder: '検索'}}}),
    redirectPlugin({config: redirects})
  ],
  extendsMarkdown(md) {
    const fence = md.renderer.rules.fence;
    md.renderer.rules.fence = (tokens, index, ...args) => {
      const token = tokens[index];
      if (token.info.trim() === 'js chart-editor') {
        return '<ClientOnly><ChartEditor code="' + md.utils.escapeHtml(token.content) + '" /></ClientOnly>';
      }
      return fence(tokens, index, ...args);
    };
  },
  theme: defaultTheme(themeOptions)
});
