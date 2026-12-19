<p align="center">
  <img src="docs/.vuepress/public/logo.svg" style="width: 300px;">
</p>

# chartjs-plugin-streaming

[![npm](https://img.shields.io/npm/v/chartjs-plugin-streaming.svg?style=flat-square)](https://www.npmjs.com/package/@robloche/chartjs-plugin-streaming) [![GitHub Workflow Status](https://img.shields.io/github/workflow/status/nagix/chartjs-plugin-streaming/CI?style=flat-square)](https://github.com/robloche/chartjs-plugin-streaming/actions?query=workflow%3ACI+branch%3Amaster) [![Code Climate](https://img.shields.io/codeclimate/maintainability/nagix/chartjs-plugin-streaming.svg?style=flat-square)](https://codeclimate.com/github/nagix/chartjs-plugin-streaming) [![Awesome](https://awesome.re/badge-flat2.svg)](https://github.com/chartjs/awesome)

*[Chart.js](https://www.chartjs.org) plugin for live streaming data*

Forked from https://github.com/nagix/chartjs-plugin-streaming because it appears to be unmaintained.

chartjs-plugin-streaming 3.x requires Chart.js 4.1.1 or later. If you need Chart.js 2.x support, use the following versions.

- For Chart.js 2.9.x, 2.8.x or 2.7.x, use [version 1.9.0](https://github.com/nagix/chartjs-plugin-streaming/releases/tag/v1.9.0) ([tutorials](https://nagix.github.io/chartjs-plugin-streaming/1.9.0/) and [samples](https://nagix.github.io/chartjs-plugin-streaming/1.9.0/samples/))
- For Chart.js 2.6.x, use [version 1.2.0](https://github.com/nagix/chartjs-plugin-streaming/releases/tag/v1.2.0)
- For Chart.js 4.x, use [version 3.0.0](https://github.com/Robloche/chartjs-plugin-streaming)

## Documentation

- [Introduction](https://nagix.github.io/chartjs-plugin-streaming/master/guide/)
- [Getting Started](https://nagix.github.io/chartjs-plugin-streaming/master/guide/getting-started.html)
- [Options](https://nagix.github.io/chartjs-plugin-streaming/master/guide/options.html)
- [Data Feed Models](https://nagix.github.io/chartjs-plugin-streaming/master/guide/data-feed-models.html)
- [Integration](https://nagix.github.io/chartjs-plugin-streaming/master/guide/integration.html)
- [Performance](https://nagix.github.io/chartjs-plugin-streaming/master/guide/performance.html)
- [Migration](https://nagix.github.io/chartjs-plugin-streaming/master/guide/migration.html)
- [Tutorials](https://nagix.github.io/chartjs-plugin-streaming/master/tutorials/)
- [Samples](https://nagix.github.io/chartjs-plugin-streaming/master/samples/)

## Development

### Burki24 maintenance baseline

This fork starts from qultoltd commit `aa653d89c224390c15ca39c22b9a28263a3ea981`
(3.1.0). The first infrastructure step preserves the plugin sources, package
name, public API and all three upstream bundles. No npm publication or JSLive
asset replacement is performed by this step. Upstream links above remain
historical references, not this fork's release status.

Use Node.js **24.19.0** (see `.nvmrc`) and npm **11.21.0**. These are development
tool requirements, not new runtime requirements for users of the browser plugin.
Install the locked dependencies without lifecycle scripts:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run audit:dependencies
npx playwright install chromium
npm run verify
```

CI checks the complete lockfile before the platform and documentation builds.
Automatic versioning runs the same audit independently. Audit errors and
findings of moderate severity or higher block both workflows.

CI installs Chromium system dependencies as well (`--with-deps`) and runs on
Windows and Linux. A local Chromium-based browser can be selected with
`STREAMING_BROWSER_EXECUTABLE` (absolute executable path). Browser tests block
network requests and never contact Symcon. The package test requires `tar`,
available on the CI runners and current Windows installations.

The following commands will then be available from the repository root:

```bash
npm run build      # build dist files
npm run build:dev  # build and watch for changes
npm run lint       # perform code linting
npm test           # packed consumer entry points and reproducible bundle checks
npm run test:browser # realtime lifecycle smoke tests
npm run verify     # build, package tests, lint and browser tests
npm run package    # create an archive with dist files
npm run docs       # generate documentation (`dist/docs`)
npm run docs:dev   # generate documentation and watch for changes
npm run test:docs  # exercise the built documentation in Chromium
```

The `main`, `module`, `unpkg` and `jsdelivr` paths deliberately retain the
existing `dist/@qultoltd/` layout. The `module` field is the historical bundler
ESM entry; this step does not introduce a Node.js `exports` map. Package tests
pack and extract a real npm archive, load its CommonJS entry in a fresh process,
and bundle its ESM entry. CDN and declaration files must be present too.

Build reproducibility covers the JavaScript bundles with the locked toolchain,
not archive timestamps or the documentation website. The original copyright
notice is retained instead of changing with the build machine's current year.
CI also rejects uncommitted changes in `dist` or the lockfile after verification.

The browser matrix covers Chart.js 4.1.1 (locked minimum) and 4.5.1 (JSLive's
current version), with both UMD bundles. It exercises mixed line/bar charts,
scrolling, expired-data cleanup, `update('quiet')`, tooltip values, pause/resume,
and timer/listener teardown. Additional cases check annotation endpoints,
reversed scales, fixed and automatic tick spacing, ISO weeks and daylight
saving transitions in Europe/Berlin. Installed JSLive acceptance and long-term
performance remain separate checks.

The additional [JSLive compatibility checks](docs/JSLIVE_COMPATIBILITY.md) use
the current JSLive Moment/adapter/Datalabels versions. They run as part of
`npm run verify`; Luxon coverage remains unchanged. An opt-in real-clock soak
comparison loads the unchanged assets from a local JSLive checkout. Neither
test path contacts Symcon or changes the application's templates or assets.

### Development documentation

`npm run docs` builds one development site at `/chartjs-plugin-streaming/`.
There is no npm-backed version selector, no release-version placeholder, and
no tracking for the original author's Analytics account. Both language menus
link to this fork's `dev` source and GitHub releases. Editing links target `dev`.
This does not create, publish or deploy a documentation site.

The site uses the pinned VuePress 2 release candidate, Vue 3 and Vite.
The default theme provides navigation and search. A local chart editor loads
the generated streaming ESM bundle and runs the examples in the browser.
Only run trusted edits. The financial example loads the existing UMD asset
against the same Chart.js instance as the editor.

Run `npm run docs` followed by `npm run test:docs`. The blocking browser test
checks both languages, development and edit links, redirects, dataset actions,
editing and resetting a live chart, and initialization of every interactive
example. It blocks all external requests, including styles and scripts.

### Dependency maintenance

The lockfile covers the development toolchain, including documentation.
Keep the minimum Chart.js test version at 4.1.1 and the JSLive alias at 4.5.1.
The published peer range is independent of those test versions.
Two transitive dependency overrides select patched releases of `css-what`
for the documentation selector parser and `minimatch` for Archiver's
`readdir-glob`. Recheck both overrides when upgrading their parents.

Use the `@eslint/markdown` processor to lint JavaScript in fenced code blocks.
Version 7.5.1 avoids the KaTeX dependency flagged by GHSA-238p-pmpm-9mq7
when testing 9.0.0. Recheck the audit and code block coverage on upgrades.

After toolchain changes, compare all three generated bundles and verify
the ZIP and compressed tar archives before handing off changes.

### Versioning and releases

`dev` is the persistent integration branch; `main` is the stable release branch.
The fork continues the `3.x.0` version series using the JSLive commit-counting
model. Each new non-metadata commit advances the minor component. An automated
commit synchronizes `package.json`, both lockfile root versions and all three
bundles. Build number and date are derived from the source commit, not the
workflow run. Repeated runs for the same source produce identical metadata.

The fixed baseline in `.versioning.json` starts at 3.1.0 and excludes the earlier
upstream/fork history. Counting all subsequent non-metadata commits also covers
batched pushes and runs missed while the GitHub App is not yet configured.
An increment is a development revision, not an automatic release or a claim
that every commit adds a feature. Breaking changes still require an explicit
major-version decision and baseline migration.

See [Release process](docs/RELEASE_PROCESS.md) for the one-time branch/GitHub App
setup, required checks, changelog handling, manual releases and back-merges.
The metadata bot never publishes to npm, creates a tag or deploys documentation.
Package identity and asset paths remain unchanged pending a separate publication
decision. Material changes are recorded in [CHANGELOG.md](CHANGELOG.md).

### Known inherited infrastructure issues

- Cheerio currently pulls in the deprecated `whatwg-encoding` package through
  `encoding-sniffer`. Recheck this dependency when upgrading the documentation
  tools. Keep the full audit enabled for both CI and versioning.
- Historical release, publication and documentation-deployment jobs are
  disabled. Do not invoke their legacy scripts manually. Package naming,
  ownership metadata and publishing still require a separate decision.

## License

chartjs-plugin-streaming is available under the [MIT license](https://opensource.org/licenses/MIT).
