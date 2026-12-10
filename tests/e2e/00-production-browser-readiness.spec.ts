import { expect, test } from '@playwright/test'

import { gotoBuildPlanner } from './support/build-planner-page'
import { hasConfiguredPlaywrightBaseUrl } from './support/playwright-environment'

test.skip(
  !hasConfiguredPlaywrightBaseUrl && process.env.PLAYWRIGHT_TEST_BUILD !== 'true',
  'Startup checks require the production build or a deployed site.',
)

test('browser can render the production build planner', async ({ page }) => {
  await gotoBuildPlanner(page)
})

for (const [name, path] of [
  ['home', '/'],
  ['shared build', '/?build=Clarity'],
]) {
  test(`keeps the deployed ${name} readable and enables controls when hydration completes`, async ({
    page,
  }) => {
    let resumeHydration!: () => void
    const allowed = new Promise<void>((resolve) => {
      resumeHydration = resolve
    })
    await page.route('**/hydrate-loader.js', async (route) => {
      await allowed
      await route.continue()
    })
    const heading = page.getByRole('heading', { name: 'Build planner', level: 1 })
    let originalHeading
    const trigger = page.getByRole('button', { name: 'Saved builds', exact: true })
    try {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(heading).toBeVisible()
      originalHeading = await heading.elementHandle()
      await expect(trigger).toBeDisabled()
      await expect(
        page.getByRole('link', {
          name: 'Open the Battle Brothers Legends mod repository on GitHub',
        }),
      ).toHaveAttribute('href', /Legends-public$/)
    } finally {
      resumeHydration()
    }
    await expect(trigger).toBeEnabled()
    expect(await originalHeading?.evaluate((node) => node === document.querySelector('h1'))).toBe(
      true,
    )
    await trigger.click()
    await expect(page.getByRole('dialog', { name: 'Saved builds' })).toBeVisible()
  })
}

test('can load the entry module before the HTML parser reaches the planner root', async ({
  page,
}) => {
  let allowParser!: () => void
  const allowed = new Promise<void>((resolve) => {
    allowParser = resolve
  })
  await page.route('**/planner-parser-pause.js', async (route) => {
    await allowed
    await route.fulfill({ contentType: 'text/javascript', body: '' })
  })
  await page.route('**/', async (route) => {
    const response = await route.fetch()
    const html = (await response.text()).replace(
      '<body>',
      '<body><script src="/planner-parser-pause.js"></script>',
    )
    await route.fulfill({ response, body: html })
  })
  const paused = page.waitForRequest('**/planner-parser-pause.js')
  try {
    await page.goto('/', { waitUntil: 'commit' })
    await paused
    await page.evaluate(async () => {
      const entry = document.querySelector<HTMLLinkElement>(
        'link[rel="modulepreload"][href*="/assets/index-"]',
      )
      if (!entry || document.getElementById('root'))
        throw new Error('Expected the entry to be available before the planner root')
      await import(entry.href)
    })
  } finally {
    allowParser()
  }
  await page.getByRole('button', { name: 'Saved builds', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Saved builds' })).toBeVisible()
})
