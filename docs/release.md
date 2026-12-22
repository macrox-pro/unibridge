# Releasing to npm

Public packages: [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core),
[`@unibridge/react`](https://www.npmjs.com/package/@unibridge/react),
[`@unibridge/vue`](https://www.npmjs.com/package/@unibridge/vue), and
[`@unibridge/signed-payload`](https://www.npmjs.com/package/@unibridge/signed-payload) under the npm org
[unibridge](https://www.npmjs.com/org/unibridge). The playground stays private.

Publishing is **tag-driven**: push a semver git tag `vX.Y.Z`. GitHub Actions runs
`.github/workflows/release.yml`, verifies the repo, and publishes every public package with npm
provenance via [Trusted Publishing (OIDC)](https://docs.npmjs.com/trusted-publishers/).
`scripts/publish-packages.mjs` publishes only the packages missing from npm, so a run that failed
halfway can simply be re-run.

GitHub repo (`macrox-pro/unibridge`) and npm org (`unibridge`) are independent.

## One-time setup (human)

### 1. npm org

Already created: [https://www.npmjs.com/org/unibridge](https://www.npmjs.com/org/unibridge).
Your account must be able to publish packages in that org.

### 2. Auth for CI (pick one)

**Preferred — Trusted Publisher (no long-lived token):**

npm Trusted Publishing currently supports **GitHub Actions (GitHub-hosted runners)**, GitLab.com
shared runners, and CircleCI cloud. Self-hosted runners are **not** supported. This repo uses
`ubuntu-latest` (GitHub-hosted), which is fine.

npm requires **Node ≥ 22.14.0** and **npm CLI ≥ 11.5.1** for trusted publishing
([Trusted publishers](https://docs.npmjs.com/trusted-publishers/)). The Release workflow
installs Node 22 via `actions/setup-node`. Yarn 4.10 added OIDC auth for GitHub Actions and
GitLab ([Yarn 4.10.0](https://github.com/yarnpkg/berry/releases/tag/%40yarnpkg%2Fcli%2F4.10.0),
[PR 6898](https://github.com/yarnpkg/berry/pull/6898)); this repo pins Yarn 4.19.0 and
publishes with `yarn npm publish`.

1. Create the packages on npm if they do not exist yet (first publish with a token, or
   “Add package” in the org), then open each package → **Settings** → **Trusted Publisher**.
2. For **`@unibridge/core`**, **`@unibridge/react`**, **`@unibridge/vue`**, and
   **`@unibridge/signed-payload`** choose **GitHub Actions** and set:
   - **Organization or user (GitHub):** `macrox-pro`
   - **Repository:** `unibridge`
   - **Workflow filename:** `release.yml` (filename only, with `.yml`; case-sensitive)
   - **Environment name:** leave empty (unless you add a GitHub Environment)
   - **Allowed actions:** enable **`npm publish`** (required for direct publish). Configs
     created after 2026-09-03 default to **`npm stage publish` only** — without allowing
     `npm publish`, CI gets **OIDC 403** (`YN0035` / permission denied).
3. Complete the **first successful publish within 2 days** of creating the Trusted Publisher
   connection. Until then the config is unbound; if it expires, delete it and create a new one.

npm does **not** validate the Trusted Publisher form when you save it — mismatches only show
up at publish time. Existing connections cannot be edited; delete and recreate to change
fields.

The workflow already has `permissions.id-token: write` for OIDC. With a working Trusted
Publisher, provenance attestations are generated automatically for public packages from this
public repository (no extra `--provenance` flag needed beyond what we already set).

**Fallback — classic token:**

1. npm → Access Tokens → **Granular Access Token**.
2. Permissions: **Read and write** / Publish for packages in org **`unibridge`**.
3. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → New repository secret:
   - Name: `NPM_TOKEN`
   - Value: the npm token

If Trusted Publisher is configured, `NPM_TOKEN` can be omitted. If only the token is set,
publish still works; provenance still attaches from GitHub Actions when enabled in
`.yarnrc.yml` / `publishConfig.provenance`.

### 3. GitHub Actions permissions

Repo → **Settings** → **Actions** → **General**:

- Allow Actions.
- Workflow permissions: **Read and write** is enough for CI; the release job only needs
  `contents: read` + `id-token: write` (set in the workflow).

### 4. Action pins

Every workflow pins its actions to a commit SHA and names the tag in a trailing comment
(`uses: actions/checkout@<sha> # v7`). [Dependabot](../.github/dependabot.yml) opens a pull request
when a tag advances; review it and merge to move the pin.

## How to cut a release

1. Bump **all** public packages to the same version (keep them locked together):
   `packages/core`, `packages/react`, `packages/vue`, `packages/signed-payload`.
2. Commit on `main` (after review / merge).
3. Tag and push:

```sh
git checkout main
git pull
# versions in package.json are already X.Y.Z
git tag vX.Y.Z
git push origin vX.Y.Z
```

4. Watch the **Release** workflow. On success, packages appear on npm as
   `@unibridge/core@X.Y.Z`, `@unibridge/react@X.Y.Z`, `@unibridge/vue@X.Y.Z`, and
   `@unibridge/signed-payload@X.Y.Z`. If the run fails after some packages were published, re-run
   the job: packages already on npm are skipped.

The workflow fails if the tag is not `vX.Y.Z` or if any public package version differs from the tag
(`scripts/check-release-tag.mjs`).

### Troubleshooting publish 403 / OIDC denied

If Release fails at publish with `YN0035 OIDC permission denied` (HTTP 403):

1. Confirm Trusted Publisher exists on **every** public package with exact fields above.
2. Confirm **Allowed actions** includes **`npm publish`** (not only staged publish).
3. If the connection is older than 2 days and never published successfully, delete and recreate
   it, then re-run the failed Release job (or push a new tag).
4. Confirm `repository.url` in each `package.json` is
   `git+https://github.com/macrox-pro/unibridge.git`.

## Local dry-run

```sh
yarn build:packages
yarn workspace @unibridge/core npm publish --dry-run
yarn workspace @unibridge/react npm publish --dry-run
yarn workspace @unibridge/vue npm publish --dry-run
yarn workspace @unibridge/signed-payload npm publish --dry-run
node scripts/check-release-tag.mjs v0.4.0
# What the Release workflow would publish (`skip` for versions already on npm):
node scripts/publish-packages.mjs --dry-run
```

## GitHub Pages (docs + playground)

Project site URL: [https://macrox-pro.github.io/unibridge/](https://macrox-pro.github.io/unibridge/).
Playground: [https://macrox-pro.github.io/unibridge/playground/](https://macrox-pro.github.io/unibridge/playground/).

Workflow: [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) runs lint and unit
tests, `yarn build:packages`, `yarn typecheck`, then `yarn pages:build` (VitePress → `site/`,
playground `all` variant → `site/playground/`), uploads the artifact, and deploys with
`actions/deploy-pages`.
The path prefix comes from `UNIBRIDGE_SITE_BASE`; the workflow sets it to `/<repository>/`, so the
playground base is `/unibridge/playground/` for this repository.

### What is deployed

Every build is stamped with what it was built from. The menu bar shows the package version; behind it
sit the commit and the build time. The same values are in `build.json` at the site root, so a stale
deploy is one request away:

```sh
curl -s https://macrox-pro.github.io/unibridge/build.json
```

`yarn pages:build` also runs `yarn check:site`: the build fails when the first page preloads more JS
than its budget. That is where a heavy dependency imported by the docs theme gets caught.

### One-time human step (required)

CI cannot turn Pages on by itself. In the GitHub repo:

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
2. Merge the Pages workflow to `main` (or run **Deploy Pages** via `workflow_dispatch`).
3. After the first green deploy, open the URLs above.

Until Source is **GitHub Actions**, the deploy job stays blocked even if the workflow file
exists.

### Pages vs Tuna

| Surface      | Use for                                           |
| ------------ | ------------------------------------------------- |
| GitHub Pages | Published docs + published playground demo        |
| Tuna (local) | Live mini-app hosts hitting your machine / `vite` |

### SPA fallback

The playground is a single entry with **no client-side router**. A GitHub Pages `404.html`
copy of `index.html` is **N/A** for this app (deep paths under `/playground/` are not used).
