# Releasing to npm

Public packages: [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core) and
[`@unibridge/react`](https://www.npmjs.com/package/@unibridge/react) under the npm org
[unibridge](https://www.npmjs.com/org/unibridge). The playground stays private.

Publishing is **tag-driven**: push a semver git tag `vX.Y.Z`. GitHub Actions runs
`.github/workflows/release.yml`, verifies the repo, and publishes both packages with npm
provenance.

GitHub repo (`macrox-pro/unibridge`) and npm org (`unibridge`) are independent.

## One-time setup (human)

### 1. npm org

Already created: [https://www.npmjs.com/org/unibridge](https://www.npmjs.com/org/unibridge).
Your account must be able to publish packages in that org.

### 2. Auth for CI (pick one)

**Preferred — Trusted Publisher (no long-lived token):**

1. Create the packages on npm if they do not exist yet (first publish with a token, or
   “Add package” in the org), then open each package → **Settings** → **Trusted Publisher**.
2. For **both** `@unibridge/core` and `@unibridge/react` set:
   - **Organization / user (GitHub):** `macrox-pro`
   - **Repository:** `unibridge`
   - **Workflow filename:** `release.yml`
   - **Environment:** leave empty (unless you add a GitHub Environment)

The workflow already has `permissions.id-token: write` for OIDC.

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

## How to cut a release

1. Bump **both** `packages/core/package.json` and `packages/react/package.json` to the same
   version (keep them locked together).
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
   `@unibridge/core@X.Y.Z` and `@unibridge/react@X.Y.Z`.

The workflow fails if the tag is not `vX.Y.Z` or if either package version differs from the tag
(`scripts/check-release-tag.mjs`).

## Local dry-run

```sh
yarn build:packages
yarn workspace @unibridge/core npm publish --dry-run
yarn workspace @unibridge/react npm publish --dry-run
node scripts/check-release-tag.mjs v0.1.0
```
