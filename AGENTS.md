# Maintenance rules

- This repository is a standalone JavaScript plugin, not an IP-Symcon PHP module.
- Tag, publish or deploy only when explicitly requested.
- Read `README.md`, `package.json`, the lockfile and affected workflows first.
- Preserve the plugin API, upstream license/history and unrelated local changes.
- Keep build infrastructure, dependency upgrades and runtime fixes in separate,
  test-backed steps. Do not change JSLive from this repository's maintenance task.
- Use the development versions in `.nvmrc` and `packageManager`, install with
  `npm ci --ignore-scripts`, and run `npm run verify` before handing off changes.
- Check `npm run package` and bundle/lockfile diffs for packaging changes.
- For documentation changes, run `npm run docs` and `npm run test:docs` too.
  Keep the documentation CI check blocking; never deploy as part of verification.
- Never use a passing smoke test as proof of full Chart.js or JSLive compatibility.

## Git and commit handoff

Work on `dev`. Follow the shared Git workflow in
`../SymconDevelopment/standards/GIT_WORKFLOW.md`, especially
`#commit-entwurf-in-github-desktop`. The handoff also applies to standalone clones.

- Verify the repository and branch in GitHub Desktop. Enter the English subject
  in `Summary` and the English explanation in `Description`. Read both back.
- Preserve existing drafts, file selection and the Git index. Only the user
  commits and pushes.
- If entry or verification fails, explain why and provide the two texts in
  separate plain-text blocks in chat. Otherwise just confirm the handoff.

## Branches, versions and releases

- `dev` is the persistent integration branch; `main` contains controlled releases.
- Continue the `major.minor.0` version series from 3.1.0. Each new non-metadata
  commit increases the minor component; metadata commits do not count.
- `.versioning.json` defines the explicit counting baseline. Do not change it
  outside a requested version migration or history-recovery task.
- Reserve the commit-subject prefix `CHORE: Update package metadata` for the bot.
- On `dev`, the metadata workflow owns package and lockfile versions,
  `package.json.streamingMetadata`, and regenerated bundle versions. Do not
  update them manually outside a requested metadata task.
- Record material changes under `Unreleased` in `CHANGELOG.md`.
- Follow `docs/RELEASE_PROCESS.md` for setup, `dev` to `main`, immutable tags,
  manual GitHub releases, and merging the complete result back into `dev`.
- Metadata automation never tags, publishes or deploys. The inherited release,
  npm publication and documentation deployment jobs are deliberately disabled.
