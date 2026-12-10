import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { gotoBuildPlannerUrl } from './support/build-planner-page'

async function checkAccessibility(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
        .map((animation) => animation.finished),
    )
  })
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  ).toEqual([])
}

test.describe('Planner accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await gotoBuildPlannerUrl(page, '/?build=Clarity,Perfect+Focus&detail=perk&perk=Clarity')
  })

  test('shared workspace', async ({ page }) => {
    await checkAccessibility(page)
  })

  test.describe('with a filtered and expanded category', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByLabel('Search perks').fill('Clarity')
      await expect(page.getByRole('button', { name: 'Inspect Clarity', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Expand category Traits' }).click()
    })
    test('category results', async ({ page }) => {
      await checkAccessibility(page)
    })
    test('perk filter menu', async ({ page }) => {
      await page.getByRole('button', { name: 'Filter perks' }).click()
      await checkAccessibility(page)
    })
    for (const [button, dialog] of [
      ['Saved builds', 'Saved builds'],
      ['Professions', 'Profession planner'],
    ]) {
      test(dialog + ' dialog', async ({ page }) => {
        await page.getByRole('button', { name: button, exact: true }).click()
        await expect(page.getByRole('dialog', { name: dialog })).toBeVisible()
        await checkAccessibility(page)
      })
    }
  })
})

test('fits profession controls at narrow widths and keeps keyboard focus through picks and undo', async ({
  page,
  browserName,
}) => {
  await gotoBuildPlannerUrl(page, '/', { width: 320, height: 640 })
  const catalogSummary = page.getByRole('banner').locator('dl')
  expect(
    await catalogSummary.evaluate((summary) => {
      const bounds = summary.getBoundingClientRect()
      return [...summary.querySelectorAll('dt,dd')].every(
        (item) =>
          item.getBoundingClientRect().right <= bounds.right &&
          item.getBoundingClientRect().left >= bounds.left,
      )
    }),
  ).toBe(true)
  const trigger = page.getByRole('button', { name: 'Professions', exact: true })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await dialog.getByRole('button', { name: 'Woodworking', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('heading', { name: 'Planned professions (1 point)' })).toBeFocused()
  await page.keyboard.press(
    browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
  )
  await expect(dialog.getByRole('button', { name: 'Undo last choice' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(
    dialog.getByRole('heading', { name: 'Planned professions (0 points)' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('copies profession rolls and pick order into a working link alongside combat picks', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset.copiedPlan = value
        },
      },
    }),
  )
  await gotoBuildPlannerUrl(page, '/?build=Clarity')
  await page.getByRole('button', { name: 'Professions', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  await dialog.getByRole('combobox', { name: 'Rolled extra root' }).selectOption('LegendScholar')
  await dialog
    .getByRole('combobox', { name: /Rolled favoured enemy/ })
    .selectOption('LegendFavouredEnemyBeast')
  for (const name of ['Scholar', 'Woodworking'])
    await dialog.getByRole('button', { name, exact: true }).click()
  await dialog.getByRole('button', { name: 'Copy profession plan link' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Profession link copied.')
  const link = await page.locator('html').getAttribute('data-copied-plan')
  expect(new URL(link!).searchParams.get('build')).toBe('Clarity')
  await page.goto(link!)
  await expect(dialog.locator('ol li')).toHaveText(['Scholar', 'Woodworking'])
  await expect(dialog.getByRole('combobox', { name: /Rolled favoured enemy/ })).toHaveValue(
    'LegendFavouredEnemyBeast',
  )
  await expect(dialog.getByRole('combobox', { name: 'Rolled extra root' })).toHaveValue(
    'LegendScholar',
  )
})

test('shows living, skeleton and zombie starting attributes for an inherited background', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(
    page,
    '/?detail=background&background=background.executioner&background-source=executioner-southern',
  )
  const section = page.getByTestId('detail-background-metadata-section')
  await section.getByRole('button', { name: 'Background details' }).click()
  const hitpoints = section
    .getByRole('listitem')
    .filter({ has: page.getByText('Hitpoints', { exact: true }) })
    .getByTestId('detail-background-starting-attribute-value')
  for (const [actor, min, max] of [
    ['Living', '57', '70'],
    ['Zombie', '72', '85'],
    ['Skeleton', '47', '60'],
  ]) {
    await section.getByRole('combobox', { name: 'Recruit type' }).selectOption(actor)
    await expect(hitpoints).toHaveText(new RegExp(min + '\\D+' + max))
  }
})

test('uses the active dialog for fallback copying and closes shared plans on browser Back', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = (command: string) => {
      const field = document.activeElement
      if (command !== 'copy' || !(field instanceof HTMLTextAreaElement)) return false
      document.documentElement.dataset.selectedPlan = field.value.slice(
        field.selectionStart,
        field.selectionEnd,
      )
      return true
    }
  })
  await gotoBuildPlannerUrl(page, '/?build=Clarity')
  await page.evaluate(() => {
    window.location.hash = 'profession-background=Apprentice&plan=LegendWoodworking'
  })
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  const copy = dialog.getByRole('button', { name: 'Copy profession plan link' })
  await copy.focus()
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('status')).toHaveText('Profession link copied.')
  await expect(copy).toBeFocused()
  expect(await page.locator('html').getAttribute('data-selected-plan')).toContain(
    'plan=LegendWoodworking',
  )
  await page.goBack()
  await expect(dialog).toBeHidden()
  await page.goForward()
  await expect(dialog.locator('ol li')).toHaveText(['Woodworking'])
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(() => new URL(page.url()).hash).toBe('')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Professions', exact: true })).toBeVisible()
  await expect(dialog).toBeHidden()
  expect(new URL(page.url()).searchParams.get('build')).toBe('Clarity')
})

test('loads visible combat and profession images and enforces the profession point budget', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await gotoBuildPlannerUrl(page, '/?build=Clarity&detail=perk&perk=Clarity')
  const perkIcon = page.getByTestId('build-perks-bar').locator('img').first()
  await expect(perkIcon).toBeAttached()
  await perkIcon.evaluate(async (image) => {
    await (image as HTMLImageElement).decode()
  })
  await page.getByRole('button', { name: 'Professions', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  const icons = dialog.getByRole('list').locator('img')
  expect(await icons.count()).toBeGreaterThan(5)
  for (const icon of await icons.all()) {
    await expect
      .poll(() =>
        icon.evaluate(
          (image) =>
            (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true)
    await icon.evaluate(async (image) => {
      await (image as HTMLImageElement).decode()
    })
  }
  for (const name of [
    'Cooking',
    'Fletching',
    'Gathering',
    'Healing',
    'Repairing',
    'Scrapping',
    'Scouting',
    'Training',
  ]) {
    await dialog.getByRole('button', { name, exact: true }).click()
  }
  await expect(
    dialog.getByRole('heading', { name: 'Planned professions (8 points)' }),
  ).toBeVisible()
  await expect(dialog.getByText('No further picks are available for this plan.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Undo last choice' }).click()
  await expect(dialog.getByRole('button', { name: 'Training', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('Background planning accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await gotoBuildPlannerUrl(
      page,
      '/?detail=background&background=background.executioner&background-source=executioner-southern&build=Clarity',
      { width: 1024, height: 768 },
    )
    await page.getByRole('button', { name: 'Background details' }).click()
  })
  test('expanded background details', async ({ page }) => {
    await checkAccessibility(page)
  })
  test('background filter menu and keyboard dismissal', async ({ page }) => {
    const expand = page.getByRole('button', { name: 'Expand background fit' })
    if (await expand.isVisible()) await expand.click()
    await page.getByRole('button', { name: 'Filter backgrounds' }).click()
    const filters = page.getByRole('region', { name: 'Background filters' })
    await expect(filters).toBeVisible()
    await checkAccessibility(page)
    await filters.getByRole('checkbox').first().focus()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Filter backgrounds' })).toBeFocused()
  })
  test('clear confirmation', async ({ page }) => {
    await page.getByTestId('clear-build-button').click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await checkAccessibility(page)
  })
})

test('keeps controls below a full mobile results list visible and tappable after scrolling', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, '/?build=Clarity,Perfect+Focus&detail=perk&perk=Clarity', {
    width: 390,
    height: 844,
  })
  const rails = [
    page.getByRole('button', { name: /^(Expand|Collapse) category filters$/ }),
    page.getByRole('button', { name: /^(Expand|Collapse) background fit$/ }),
  ]
  for (const rail of rails) {
    for (const fraction of [0.2, 0.5, 0.8]) {
      const expanded = await rail.getAttribute('aria-expanded')
      const position = await rail.evaluate(
        (button, fraction) => ({
          x: Math.floor(button.clientWidth * fraction),
          y: Math.floor(button.clientHeight / 2),
        }),
        fraction,
      )
      // Let Playwright bring each point into view after the window-scrolled list remeasures.
      await rail.click({ position })
      await expect(rail).toHaveAttribute('aria-expanded', expanded === 'true' ? 'false' : 'true')
    }
  }
})

for (const [name, target] of [
  ['Skip to main content', 'main-content'],
  ['Skip to background rankings', 'background-rankings'],
]) {
  test(name + ' bypasses the header with the keyboard', async ({ page, browserName }) => {
    await gotoBuildPlannerUrl(page, '/')
    const next = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
    await page.keyboard.press(next)
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    if (target === 'background-rankings') await page.keyboard.press(next)
    const link = page.getByRole('link', { name, exact: true })
    await expect(link).toBeFocused()
    await expect(link).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page.locator('#' + target)).toBeFocused()
  })
}

test('opens a shared build at the heading on a phone', async ({ page }) => {
  await gotoBuildPlannerUrl(page, '/?build=Clarity,Perfect+Focus', { width: 390, height: 844 })
  await expect(
    page.getByTestId('results-list').locator('[data-viewport-type="window"]'),
  ).toBeAttached()
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
