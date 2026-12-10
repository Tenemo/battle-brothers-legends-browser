import { expect, test } from '@playwright/test'

import { gotoBuildPlanner } from './support/build-planner-page'
import { hasConfiguredPlaywrightBaseUrl } from './support/playwright-environment'

test.skip(
  !hasConfiguredPlaywrightBaseUrl,
  'Production browser readiness only runs against the deployed site.',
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
