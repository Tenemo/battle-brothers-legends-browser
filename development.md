# Development

To regenerate Legends 20.0.4 data, set `LEGENDS_REFERENCE_TAG` to `20.0.4`, run `pnpm ensure:legends-reference`, and run `pnpm sync:perks` with `LEGENDS_ASSET_ARCHIVE` set to the release asset ZIP. The importer also reads the installed game archives.

Use the Node.js and pnpm versions specified in `package.json`. Install dependencies with `pnpm install --frozen-lockfile`, run the non-browser checks with `pnpm check:ci:non-e2e`, and run browser tests with `pnpm test:e2e` after installing the required Playwright browsers.

Type checking uses TypeScript 7 through the `typescript-compiler` package alias. The `typescript` alias provides the TypeScript 6 compatibility API required by ESLint and other build tools. Keep the Playwright package and production browser container versions aligned; the test suite checks this pairing.

## Web quality checks

After a production build, run `pnpm check:html` and `pnpm check:performance` with Chrome and Java available. Each command serves `dist` on an isolated local port. Set `PLANNER_AUDIT_URL` to a deployed preview origin to run the same audit there. CI runs both after the Netlify build and uploads the HTML snapshots, Nu results, individual Lighthouse reports, and performance summary from `test-results/web-quality`.

The HTML check validates the served source and the hydrated home and 22-perk shared build, plus profession, saved-build, and background-detail views. It also checks required metadata, structured data, and referenced preloads and icons. The keyboard suite checks the first Tab and both skip-link destinations.

Lighthouse checks the median of three fresh-profile runs per route on mobile and desktop. Each route must score at least 90 for performance, paint its first content within 2 seconds and its largest content within 2.5 seconds, keep total blocking time at or below 300 ms, and keep cumulative layout shift at or below 0.1. Script and image transfer limits are respectively 320 and 160 KiB on home and 480 and 420 KiB on the shared build. The summary records the observed controls-ready mark separately from Lighthouse’s simulated paint timings. It also measures a click adding Clarity to the dense build through completion of the updated background ranking in an unthrottled browser at each viewport.
