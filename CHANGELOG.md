# Changelog

## Unreleased

### Added

- CI and automatic versioning now require a successful npm audit of build,
  test and documentation dependencies. Findings of moderate severity or
  higher and registry errors block the workflows.

- JSLive compatibility coverage for Chart.js 4.5.1, Moment 2.31.0, its 1.0.1
  adapter and Datalabels 2.2.0 in UTC/Berlin, plus an opt-in bounded real-time
  comparison against the unchanged JSLive streaming 3.1.0 asset.

- JSLive-style development versioning on `dev`, with `major.minor.0` package
  versions, source-derived build metadata and synchronized distribution bundles.
- A controlled `dev`/`main` release process with manual, immutable tags/releases
  and back-merges; automatic publication and deployment remain disabled.
- Reproducible builds, package checks, browser lifecycle coverage and a local
  development documentation build for the maintenance fork.

### Changed

- Run ESLint checks sequentially and use the official Markdown processor for
  fenced code. Switch to the official Rollup Terser plugin, retain source
  comments in unminified bundles and enforce LF for text files.
- Split annotation handling, expired data cleanup and realtime tick generation
  into smaller internal helpers. Add regression coverage for clipped and reversed
  axes, data label alignment, time boundaries and daylight saving transitions.
- Update the locked build, lint, packaging and documentation tools, including
  Rollup, Terser, ESLint, Archiver and Luxon. Regenerate the minified bundle
  with the patched minifier and keep both Chart.js compatibility targets.
- Migrate documentation to VuePress 2 and Vite with a local interactive
  chart editor. Check all English and Japanese live examples offline.

### Fixed

- Stop realtime scale timers when Chart.js replaces or removes their scale,
  including cancelled, failed and nested updates and replacement from a refresh
  callback. Preserve surviving scales and repeated transitions back to realtime.

- Prevent stopped or replaced streaming timers from restarting after callbacks.
- Stop refresh processing when `onRefresh` destroys its chart.
- Restore temporary controller methods after failed, cancelled or nested quiet
  updates while preserving pre-existing method descriptors.
- Cancel pending hover replays when a chart is destroyed, including destruction
  from rendering callbacks, without accessing the disposed chart afterward.
- Keep tooltip selections and displayed values aligned with retained data when
  expired points are removed; clear expired selections and refresh external
  tooltips after data synchronization, including on paused scales.

This section describes unpublished fork work since the qultoltd 3.1.0 baseline.
It does not replace or relabel upstream tags or releases.
