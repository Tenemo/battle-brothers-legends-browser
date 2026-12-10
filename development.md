# Development

To regenerate Legends 20.0.4 data, set `LEGENDS_REFERENCE_TAG` to `20.0.4`, run `pnpm ensure:legends-reference`, and run `pnpm sync:perks` with `LEGENDS_ASSET_ARCHIVE` set to the release asset ZIP. The importer also reads the installed game archives.

Use the Node.js and pnpm versions specified in `package.json`. Install dependencies with `pnpm install --frozen-lockfile`, run the non-browser checks with `pnpm check:ci:non-e2e`, and run browser tests with `pnpm test:e2e` after installing the required Playwright browsers.

Type checking uses TypeScript 7 through the `typescript-compiler` package alias. The `typescript` alias provides the TypeScript 6 compatibility API required by ESLint and other build tools. Keep the Playwright package and production browser container versions aligned; the test suite checks this pairing.
