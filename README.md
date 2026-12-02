# Battle Brothers Legends mod build planner

[battlebrothers.academy](https://battlebrothers.academy/)

[![Netlify status](https://api.netlify.com/api/v1/badges/cba24033-4bc9-404c-9da7-9fdba32424d4/deploy-status)](https://app.netlify.com/projects/battle-brothers-browser/deploys)
[![Web status](https://img.shields.io/website?url=https%3A%2F%2Fbattlebrothers.academy%2F&label=web%20status&style=flat&labelColor=545A61&color=BEF9C6)](https://battlebrothers.academy/)

[![Production e2e](https://img.shields.io/github/actions/workflow/status/Tenemo/battle-brothers-legends-browser/production-e2e.yml?branch=master&label=production%20e2e&style=flat&labelColor=545A61&color=BEF9C6)](https://github.com/Tenemo/battle-brothers-legends-browser/actions/workflows/production-e2e.yml)
[![CI](https://img.shields.io/github/actions/workflow/status/Tenemo/battle-brothers-legends-browser/ci.yml?branch=master&label=ci&style=flat&labelColor=545A61&color=BEF9C6)](https://github.com/Tenemo/battle-brothers-legends-browser/actions/workflows/ci.yml)

<img src="./public/seo/build-planner-preview.webp" alt="Battle Brothers Legends build planner showing a selected Arbalester background, build perks, background ranking, matched perk groups, and perk categories." width="900" />

A compact build planner for the Battle Brothers Legends mod.

Use it to:

- Search the Legends perk catalog.
- Filter perks by category and perk group.
- Pick perks into a build and compare shared perk group coverage.
- Rank backgrounds against the current build.
- Inspect perk, perk group, and background details.
- Save, load, and share builds from the browser.

The planner supports [Legends 19.4.22](https://github.com/Battle-Brothers-Legends/Legends-public/releases/tag/19.4.22), using its perk data, game icons, background rules, scenario sources, and dynamic perk group information to keep build planning fast and readable.

## Development

Use the Node.js and pnpm versions specified in `package.json`. Install dependencies with `pnpm install --frozen-lockfile`, run the non-browser checks with `pnpm check:ci:non-e2e`, and run browser tests with `pnpm test:e2e` after installing the required Playwright browsers.

Type checking uses TypeScript 7 through the `typescript-compiler` package alias. The `typescript` alias provides the TypeScript 6 compatibility API required by ESLint and other build tools. Keep the Playwright package and production browser container versions aligned; the test suite checks this pairing.
