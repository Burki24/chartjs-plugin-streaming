const {FlatCompat} = require('@eslint/eslintrc');
const {fixupConfigRules} = require('@eslint/compat');
const js = require('@eslint/js');
const markdown = require('@eslint/markdown').default;

const compat = new FlatCompat({baseDirectory: __dirname, recommendedConfig: js.configs.recommended});

// Retain the upstream Chart.js and ES2018 rules alongside the project overrides.
module.exports = [
  {ignores: ['dist/**', 'docs/.vuepress/.temp/**', 'docs/.vuepress/.cache/**',
    'docs/scripts/chartjs-chart-financial.js', '**/*.md/*', '!**/*.md/*.{js,cjs,mjs}']},
  ...fixupConfigRules(compat.config({
    extends: ['./.eslintrc.yml'],
    overrides: [{files: ['types/**/*.ts'], extends: ['./types/.eslintrc.yml']}]
  })).map(config => ({...config, ignores: ['tests/**']})),
  ...markdown.configs.processor,
  {files: ['docs/.vuepress/*.{js,mjs}'], languageOptions: {ecmaVersion: 2022}},
  // ES2018 requires a binding even when an optional plugin is absent.
  {files: ['src/plugins/plugin.streaming.js'], rules: {'no-unused-vars': ['error', {caughtErrorsIgnorePattern: '^e$'}]}},
  ...compat.config({overrides: [{files: ['tests/**/*.cjs'], extends: ['./tests/.eslintrc.yml']}]})
];
