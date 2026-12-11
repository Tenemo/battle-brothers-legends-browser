import { expect, test, type Locator } from '@playwright/test'
import {
  buildPerkTooltipPreviewTimeoutMs,
  getDetailPanel,
  expectSearchParam,
  expectBackgroundFitCalculationComplete,
  getBackgroundFitPanel,
  getGameIconImageCdnSrcPattern,
  getSidebarPerkGroupButton,
  getResultsList,
  gotoBuildPlanner,
  gotoBuildPlannerUrl,
  inspectPerkFromResults,
  searchPerks,
} from './support/build-planner-page'

const maximumTypographyFontSizeDifference = 0.1

for (const { perkName, description } of [
  {
    perkName: 'Perfect Focus',
    description:
      'Fatigue cost will increase by 50% for each subsequent use this combat. The Fatigue cost will be reduced by 50% at the start of each turn down to 30.',
  },
  {
    perkName: 'Battle Flow',
    description: 'reduce current Fatigue by 10% of characters base maximum Fatigue',
  },
]) {
  test(`shows the updated ${perkName} description`, async ({ page }) => {
    await gotoBuildPlanner(page)
    await searchPerks(page, perkName)
    await inspectPerkFromResults(page, perkName)

    await expect(getDetailPanel(page)).toContainText(description)
  })
}

function readBackgroundSourceProbabilityLabel(label: string): number {
  const normalizedLabel = label.trim()

  if (normalizedLabel === 'Guaranteed') {
    return 1
  }

  const chanceMatch = /^<?([\d.]+)% chance$/u.exec(normalizedLabel)

  if (!chanceMatch) {
    throw new Error(`Unexpected background source probability label: ${label}`)
  }

  return Number(chanceMatch[1]) / 100
}

async function expectImageToLoad(imageLocator: Locator): Promise<void> {
  await expect
    .poll(() =>
      imageLocator.evaluate(
        (element) =>
          element instanceof HTMLImageElement &&
          element.complete &&
          element.naturalWidth > 0 &&
          element.naturalHeight > 0,
      ),
    )
    .toBe(true)
}

const reportedPeddlerStudyResourceBuildUrl =
  '/?build=Muscularity,Brawny,Perfect+Fit,Colossus,Perfect+Focus,Athlete,Clarity,Lithe,Polearm+Mastery,Heightened+Reflexes,Alert,Onslaught,Berserk,Killing+Frenzy,In+the+Zone,First+Blood,Double+Strike,Bloody+Harvest&optional=Berserk,Killing+Frenzy,In+the+Zone,First+Blood,Double+Strike,Bloody+Harvest'

const reportedRangerChanceExplanationBuildUrl =
  '/?detail=background&background=background.legend_ranger&background-source=legend-ranger&build=Devastating+Strikes,Pathfinder,Lookout,Bullseye,Keen+Eyesight,Dodge,Relentless,Greed,Heightened+Reflexes,Berserk,Poison+Mastery,Nightvision,Ballistics,Anticipation,Perfect+Fit,Alert,Brawny,Muscularity&optional=Poison+Mastery,Nightvision,Ballistics,Anticipation,Perfect+Fit,Alert,Brawny,Muscularity'

const reportedHunterChanceExplanationBuildUrl =
  '/?detail=background&background=background.hunter&background-source=hunter&build=Devastating+Strikes,Pathfinder,Lookout,Bullseye,Keen+Eyesight,Dodge,Relentless,Greed,Heightened+Reflexes,Berserk,Poison+Mastery,Nightvision,Ballistics,Anticipation,Perfect+Fit,Alert,Brawny,Muscularity&optional=Poison+Mastery,Nightvision,Ballistics,Anticipation,Perfect+Fit,Alert,Brawny,Muscularity'

test('starts with an empty detail panel until a perk or background is selected', async ({
  page,
}) => {
  await gotoBuildPlanner(page)

  await expect(
    page.getByRole('heading', { level: 2, name: 'Select a perk or background' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show all categories' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByTestId('perk-row').first()).toBeVisible()
  await expect(page.locator('[data-testid="perk-row"][data-selected="true"]')).toHaveCount(0)
  await expectSearchParam(page, 'category', null)
})

test('keeps Versatile open when its own placement pill is activated', async ({
  page,
  hasTouch,
}) => {
  await gotoBuildPlannerUrl(
    page,
    '/?detail=perk&perk=Versatile&category=Weapon&group-weapon=Throwing',
  )
  const detail = getDetailPanel(page)
  const heading = detail.getByRole('heading', { name: 'Versatile', exact: true })
  const pill = detail.getByRole('button', { name: 'Versatile', exact: true })
  await expect(heading).toBeVisible()
  const initialUrl = page.url()
  const initialHistoryLength = await page.evaluate(() => history.length)
  if (hasTouch) {
    await pill.tap()
  } else {
    await pill.hover()
    await expect(page.getByTestId('build-perk-tooltip')).toBeVisible()
    await pill.click()
  }
  await page.getByLabel('Search perks').click()
  await expect(heading).toBeVisible()
  await pill.press('Enter')
  await expect(heading).toBeVisible()
  await expect(page).toHaveURL(initialUrl)
  expect(await page.evaluate(() => history.length)).toBe(initialHistoryLength)
  await detail.getByRole('button', { name: 'Add Versatile to build', exact: true }).click()
  await expect(page.getByTestId('planner-slot-perk')).toHaveText('Versatile')
  await expect(heading).toBeVisible()
})

test('deselects an inspected result perk when it is clicked again', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Berserk')
  await inspectPerkFromResults(page, 'Berserk')

  const detailPanel = getDetailPanel(page)
  const selectedResultRows = getResultsList(page).locator(
    '[data-testid="perk-row"][data-selected="true"]',
  )

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Berserk' })).toBeVisible()
  await expect(selectedResultRows).toHaveCount(1)
  await expectSearchParam(page, 'detail', 'perk')

  await inspectPerkFromResults(page, 'Berserk')

  await expect(
    detailPanel.getByRole('heading', { level: 2, name: 'Select a perk or background' }),
  ).toBeVisible()
  await expect(selectedResultRows).toHaveCount(0)
  await expectSearchParam(page, 'detail', null)
})

test('blank space clears inspected perks and group selections while preserving the build and search', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(
    page,
    '/?build=Net+Mastery&optional=Net+Mastery&detail=perk&perk=Net+Mastery&category=Class&group-class=Nets&search=Net',
    { width: 1920, height: 1080 },
  )
  const bar = page.getByTestId('build-perks-bar')
  const tile = bar.getByTestId('planner-slot-perk')
  await expect(tile).toHaveAttribute('data-selected', 'true')
  const blank = { x: 360, y: 12 }
  await bar.click({ position: blank })
  await expect(
    getDetailPanel(page).getByRole('heading', { name: 'Select a perk or background' }),
  ).toBeVisible()
  await expect(tile).toHaveAttribute('data-selected', 'false')
  await expect(tile).toHaveAttribute('data-requirement', 'optional')
  await expectSearchParam(page, 'detail', null)
  await expectSearchParam(page, 'group-class', null)
  await expect(page.getByLabel('Search perks')).toHaveValue('Net')
  const historyLength = await page.evaluate(() => history.length)
  await bar.click({ position: blank })
  expect(await page.evaluate(() => history.length)).toBe(historyLength)
  await page.goBack()
  await expect(tile).toHaveAttribute('data-selected', 'true')
  await expectSearchParam(page, 'group-class', 'Nets')
})

test('blank space below search results clears a group even with no detail open', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, '/?category=Class&group-class=Nets&search=no-such-perk', {
    width: 1920,
    height: 1080,
  })
  await expect(page.getByText('No perks found', { exact: true })).toBeVisible()
  await expectSearchParam(page, 'group-class', 'Nets')
  const results = getResultsList(page)
  const bounds = await results.boundingBox()
  if (!bounds) throw new Error('Search results are not visible')
  await results.click({ position: { x: bounds.width / 2, y: bounds.height - 16 } })
  await expectSearchParam(page, 'group-class', null)
  await expect(page.getByLabel('Search perks')).toHaveValue('no-such-perk')
})

test('controls, dialog dismissal, text, and drags preserve the inspected perk', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, '/?detail=perk&perk=Berserk', { width: 1920, height: 1080 })
  const detail = getDetailPanel(page)
  const heading = detail.getByRole('heading', { name: 'Berserk', exact: true })
  await heading.click()
  const add = detail.getByRole('button', { name: 'Add Berserk as optional', exact: true })
  await add.locator('svg').click()
  const bar = page.getByTestId('build-perks-bar')
  await expect(bar.getByTestId('planner-slot-perk')).toHaveAttribute('data-requirement', 'optional')
  await page.getByLabel('Search perks').click()
  await page.getByRole('button', { name: 'Clear build', exact: true }).click()
  await page.getByRole('button', { name: 'Keep build' }).click()
  await page.getByRole('button', { name: 'Filter perks' }).click()
  const checkbox = page.getByTestId('origin-perk-groups-checkbox')
  await checkbox.locator('..').click()
  await bar.click({ position: { x: 360, y: 12 } })
  await expect(checkbox).toBeHidden()
  await expect(heading).toBeVisible()
  const bounds = await bar.boundingBox()
  if (!bounds) throw new Error('Picked perks are not visible')
  await page.mouse.move(bounds.x + 360, bounds.y + 12)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 430, bounds.y + 12, { steps: 4 })
  await page.mouse.up()
  await expect(heading).toBeVisible()
  await bar.click({ button: 'right', position: { x: 360, y: 12 } })
  await expect(heading).toBeVisible()
  await page.getByLabel('Search perks').fill('Colossus')
  await page.getByRole('button', { name: 'Inspect Colossus', exact: true }).press('Enter')
  await expect(detail.getByRole('heading', { name: 'Colossus', exact: true })).toBeVisible()
})

test('clicking or tapping blank space deselects a background', async ({ page, hasTouch }) => {
  await gotoBuildPlannerUrl(
    page,
    '/?build=Net+Mastery&detail=background&background=background.hunter&background-source=hunter',
  )
  await expect(
    getDetailPanel(page).getByRole('heading', { level: 2, name: /Hunter/i }),
  ).toBeVisible()
  const workspace = page
    .getByTestId('build-shared-groups-list')
    .locator('[data-planner-blank-space]')
    .first()
  const position = { x: 3, y: 3 }
  if (hasTouch) await workspace.tap({ position })
  else await workspace.click({ position })
  await expectSearchParam(page, 'background', null)
  await expect(
    getDetailPanel(page).getByRole('heading', { name: 'Select a perk or background' }),
  ).toBeVisible()
})

test('groups repeated background sources in the detail panel', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Perfect Focus')
  await inspectPerkFromResults(page, 'Perfect Focus')

  const backgroundSourcesSection = page
    .getByTestId('detail-section')
    .filter({ has: page.getByRole('heading', { level: 3, name: 'Background sources' }) })

  await expect(page.getByRole('heading', { level: 2, name: 'Perfect Focus' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'Background sources' })).toBeVisible()
  await expect(
    backgroundSourcesSection
      .getByTestId('detail-background-source-names')
      .getByText(/Anatomist.*Beast Slayer.*Youngblood/i),
  ).toBeVisible()
  const groupedBackgroundSourceRow = backgroundSourcesSection.locator('li').filter({
    hasText: /Anatomist.*Beast Slayer.*Youngblood/i,
  })
  const backgroundSourceNamesFontWeight = await groupedBackgroundSourceRow
    .getByTestId('detail-background-source-names')
    .evaluate((element) => window.getComputedStyle(element).fontWeight)

  expect(Number(backgroundSourceNamesFontWeight)).toBeLessThan(600)
  await expect(groupedBackgroundSourceRow.getByText('Guaranteed')).toBeVisible()
})

test('shows imported background metadata only in the background detail panel', async ({ page }) => {
  await gotoBuildPlanner(page)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const expandBackgroundFitButton = backgroundFitPanel.getByRole('button', {
    name: 'Expand background fit',
  })

  if (await expandBackgroundFitButton.isVisible()) {
    await expandBackgroundFitButton.click()
  }

  await backgroundFitPanel.getByLabel('Search backgrounds').fill('Peddler')
  await backgroundFitPanel
    .getByRole('button', {
      name: 'Inspect background Peddler (1 / 4 veteran perk interval)',
      exact: true,
    })
    .click()

  const detailPanel = getDetailPanel(page)
  const metadataSection = detailPanel.getByTestId('detail-background-metadata-section')
  const metadataToggle = metadataSection.getByRole('button', { name: 'Background details' })

  await expect(metadataSection).toHaveJSProperty('tagName', 'SECTION')
  await expect(metadataSection.getByRole('heading', { name: 'Background details' })).toBeVisible()
  await expect(metadataToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(metadataSection.getByText('Daily cost')).toHaveCount(0)

  await metadataToggle.click()

  await expect(metadataToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(metadataSection.getByText('Daily cost:')).toBeVisible()
  await expect(
    metadataSection
      .locator('dt', { hasText: /^Daily cost:$/u })
      .locator('xpath=following-sibling::dd'),
  ).toHaveText('6')
  await expect(metadataSection.getByText('Background type:')).toBeVisible()
  await expect(metadataSection.getByText('Lowborn')).toBeVisible()
  await expect(metadataSection.getByText('Haggle')).toBeVisible()
  await expect(metadataSection.getByText('+13')).toHaveCount(1)
  const metadataParentHeading = metadataToggle
    .locator('span')
    .filter({ hasText: /^Background details$/u })
    .first()
  const excludedTraitsHeading = metadataSection.getByRole('heading', {
    level: 4,
    name: 'Excluded traits',
  })
  const metadataParentHeadingFontSize = await metadataParentHeading.evaluate((element) =>
    Number.parseFloat(window.getComputedStyle(element).fontSize),
  )
  const excludedTraitsHeadingFontSize = await excludedTraitsHeading.evaluate((element) =>
    Number.parseFloat(window.getComputedStyle(element).fontSize),
  )

  await expect(excludedTraitsHeading).toBeVisible()
  expect(excludedTraitsHeadingFontSize).toBeLessThan(metadataParentHeadingFontSize)
  const fearUndeadTraitPill = metadataSection.getByRole('button', { name: 'Fear of Undead' })
  const aggressiveTraitPill = metadataSection.getByRole('button', { name: 'Aggressive' })
  const martialTraitPill = metadataSection.getByRole('button', { name: 'Martial' })
  const fearUndeadTraitIcon = fearUndeadTraitPill.getByTestId('detail-background-trait-icon')
  const aggressiveTraitIcon = aggressiveTraitPill.getByTestId('detail-background-trait-icon')
  const martialTraitIcon = martialTraitPill.getByTestId('detail-background-trait-icon')

  await expect(fearUndeadTraitIcon).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/traits/trait_icon_47.png', 24),
  )
  await expect(aggressiveTraitIcon).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/traits/legend_aggressive.png', 24),
  )
  await expect(martialTraitIcon).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/traits/legend_martial.png', 24),
  )
  await expectImageToLoad(fearUndeadTraitIcon)
  await expectImageToLoad(aggressiveTraitIcon)
  await expectImageToLoad(martialTraitIcon)
  const traitTooltip = page.getByTestId('detail-background-trait-tooltip')

  await fearUndeadTraitPill.hover()
  await expect(traitTooltip).toBeVisible()
  await expect(traitTooltip).toContainText(
    'Some past event or particularly convincing story in this character',
  )

  await aggressiveTraitPill.hover()
  await expect(traitTooltip).toBeVisible()
  await expect(traitTooltip).toContainText(
    'This character is pretty aggressive, even to their own detriment.',
  )
  await expect(traitTooltip).not.toContainText('This background excludes this trait')
  await expect(backgroundFitPanel.getByText('Daily cost')).toHaveCount(0)
  await expect(backgroundFitPanel.getByText('Haggle')).toHaveCount(0)
})

test('keeps camp skill metadata rows tucked under their heading', async ({ page }) => {
  await gotoBuildPlanner(page)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const expandBackgroundFitButton = backgroundFitPanel.getByRole('button', {
    name: 'Expand background fit',
  })

  if (await expandBackgroundFitButton.isVisible()) {
    await expandBackgroundFitButton.click()
  }

  await backgroundFitPanel.getByLabel('Search backgrounds').fill('Vagabond')
  await backgroundFitPanel.getByRole('button', { name: /Inspect background Vagabond/u }).click()

  const detailPanel = getDetailPanel(page)
  const metadataSection = detailPanel.getByTestId('detail-background-metadata-section')
  const metadataToggle = metadataSection.getByRole('button', { name: 'Background details' })

  await metadataToggle.click()
  await expect(metadataToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(metadataSection.getByText('Camp skills')).toBeVisible()
  await expect(metadataSection.getByText('Scouting', { exact: true })).toBeVisible()
  await expect(metadataSection.getByText('Gathering', { exact: true })).toBeVisible()
  await expect(
    metadataSection.getByTestId('detail-camp-resource-modifier-value').first(),
  ).toHaveText(/^\+/u)

  const campModifierTypography = await detailPanel.evaluate((panel) => {
    function parsePixelValue(value: string) {
      const parsedValue = Number.parseFloat(value)

      return Number.isFinite(parsedValue) ? parsedValue : Number.POSITIVE_INFINITY
    }

    const campLabel = panel.querySelector('[data-testid="detail-camp-resource-modifier-label"]')
    const campValue = panel.querySelector('[data-testid="detail-camp-resource-modifier-value"]')
    const fitLabel = panel.querySelector('[data-testid="background-fit-summary-label"]')
    const fitValue = panel.querySelector('[data-testid="background-fit-summary-value"]')

    if (
      !(campLabel instanceof HTMLElement) ||
      !(campValue instanceof HTMLElement) ||
      !(fitLabel instanceof HTMLElement) ||
      !(fitValue instanceof HTMLElement)
    ) {
      return null
    }

    const campLabelStyle = window.getComputedStyle(campLabel)
    const campValueStyle = window.getComputedStyle(campValue)
    const fitLabelStyle = window.getComputedStyle(fitLabel)
    const fitValueStyle = window.getComputedStyle(fitValue)

    return {
      campLabelFontSize: parsePixelValue(campLabelStyle.fontSize),
      campValueBackgroundImage: campValueStyle.backgroundImage,
      campValueBorderRadius: campValueStyle.borderRadius,
      campValueFontSize: parsePixelValue(campValueStyle.fontSize),
      fitLabelFontSize: parsePixelValue(fitLabelStyle.fontSize),
      fitValueFontSize: parsePixelValue(fitValueStyle.fontSize),
    }
  })

  const campSkillMetrics = await metadataSection.evaluate((section) => {
    const headingElements = [...section.querySelectorAll('h4')]
    const campSkillsHeading = headingElements.find(
      (headingElement) => headingElement.textContent?.trim() === 'Camp skills',
    )
    const campSkillsSection = campSkillsHeading?.parentElement
    const firstCampSkillRow = campSkillsSection?.querySelector('li')

    if (
      !(campSkillsHeading instanceof HTMLElement) ||
      !(campSkillsSection instanceof HTMLElement) ||
      !(firstCampSkillRow instanceof HTMLElement)
    ) {
      return null
    }

    const headingRectangle = campSkillsHeading.getBoundingClientRect()
    const firstRowRectangle = firstCampSkillRow.getBoundingClientRect()

    return {
      headingHeight: headingRectangle.height,
      headingToFirstRowDistance: firstRowRectangle.top - headingRectangle.top,
    }
  })

  expect(campModifierTypography).not.toBeNull()
  expect(
    Math.abs(campModifierTypography!.campLabelFontSize - campModifierTypography!.fitLabelFontSize),
  ).toBeLessThanOrEqual(maximumTypographyFontSizeDifference)
  expect(
    Math.abs(campModifierTypography!.campValueFontSize - campModifierTypography!.fitValueFontSize),
  ).toBeLessThanOrEqual(maximumTypographyFontSizeDifference)
  expect(campModifierTypography!.campValueBackgroundImage).toBe('none')
  expect(campModifierTypography!.campValueBorderRadius).toBe('0px')
  expect(campSkillMetrics).not.toBeNull()
  expect(campSkillMetrics!.headingHeight).toBeLessThan(24)
  expect(campSkillMetrics!.headingToFirstRowDistance).toBeLessThanOrEqual(28)

  const campModifierValueSpacingMetrics = await metadataSection.evaluate((section) => {
    return [...section.querySelectorAll('[data-testid="detail-camp-resource-modifier-columns"] li')]
      .map((row) => {
        const label = row.querySelector('[data-testid="detail-camp-resource-modifier-label"]')
        const value = row.querySelector('[data-testid="detail-camp-resource-modifier-value"]')

        if (
          !(row instanceof HTMLElement) ||
          !(label instanceof HTMLElement) ||
          !(value instanceof HTMLElement)
        ) {
          return null
        }

        const labelRectangle = label.getBoundingClientRect()
        const rowRectangle = row.getBoundingClientRect()
        const valueRectangle = value.getBoundingClientRect()

        return {
          distanceFromLabel: valueRectangle.left - labelRectangle.right,
          isValueBeforeRowMiddle: valueRectangle.left < rowRectangle.left + rowRectangle.width / 2,
        }
      })
      .filter((metric) => metric !== null)
  })

  expect(campModifierValueSpacingMetrics.length).toBeGreaterThan(0)
  expect(
    campModifierValueSpacingMetrics.every(
      (metric) => metric.distanceFromLabel <= 16 && metric.isValueBeforeRowMiddle,
    ),
  ).toBe(true)
})

test('shows the dominant study resource strategy for the reported Peddler build', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, reportedPeddlerStudyResourceBuildUrl, { height: 720, width: 900 })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const expandBackgroundFitButton = backgroundFitPanel.getByRole('button', {
    name: 'Expand background fit',
  })

  if (await expandBackgroundFitButton.isVisible()) {
    await expandBackgroundFitButton.click()
  }

  await backgroundFitPanel.getByLabel('Search backgrounds').fill('Peddler')
  await backgroundFitPanel
    .getByRole('button', {
      name: 'Inspect background Peddler (1 / 4 veteran perk interval)',
      exact: true,
    })
    .click()

  const detailPanel = getDetailPanel(page)
  const backgroundFitTables = detailPanel.getByTestId('detail-background-fit-tables')
  const metricSummary = backgroundFitTables.getByTestId('background-fit-summary-table')
  const studyResourcePlan = detailPanel.getByTestId('detail-study-resource-plan')
  const mustHaveStudyResourcePlan = studyResourcePlan
    .getByTestId('detail-study-resource-plan-scope')
    .filter({ hasText: 'Must-have book/scroll usage' })
  const fullBuildStudyResourcePlan = studyResourcePlan
    .getByTestId('detail-study-resource-plan-scope')
    .filter({ hasText: 'Full-build book/scroll usage' })

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Peddler' })).toBeVisible()
  await expect(metricSummary).toBeVisible()
  await expect(backgroundFitTables.getByTestId('detail-chance-breakdown')).toHaveCount(0)
  const studyResourcePlanSpacing = await studyResourcePlan.evaluate((plan) => {
    const previousElement = plan.previousElementSibling

    if (!(previousElement instanceof HTMLElement)) {
      return null
    }

    return plan.getBoundingClientRect().top - previousElement.getBoundingClientRect().bottom
  })
  const studyResourceScopeSpacing = await studyResourcePlan.evaluate((plan) => {
    const scopeElements = [
      ...plan.querySelectorAll('[data-testid="detail-study-resource-plan-scope"]'),
    ]

    if (scopeElements.length < 2) {
      return null
    }

    const firstScopeElement = scopeElements[0]
    const secondScopeElement = scopeElements[1]

    if (
      !(firstScopeElement instanceof HTMLElement) ||
      !(secondScopeElement instanceof HTMLElement)
    ) {
      return null
    }

    return (
      secondScopeElement.getBoundingClientRect().top -
      firstScopeElement.getBoundingClientRect().bottom
    )
  })

  expect(studyResourcePlanSpacing).not.toBeNull()
  expect(studyResourcePlanSpacing!).toBeGreaterThanOrEqual(16)
  expect(studyResourceScopeSpacing).not.toBeNull()
  expect(studyResourceScopeSpacing!).toBeGreaterThanOrEqual(18)
  await expect(
    mustHaveStudyResourcePlan.getByRole('heading', {
      level: 5,
      name: 'Ancient scroll covers:',
    }),
  ).toBeVisible()
  await expect(
    mustHaveStudyResourcePlan.getByRole('heading', {
      level: 5,
      name: 'Skill book covers:',
    }),
  ).toBeVisible()
  await expect(
    fullBuildStudyResourcePlan.getByRole('heading', {
      level: 4,
      name: 'Full-build book/scroll usage',
    }),
  ).toBeVisible()
  const ancientScrollCoveredPerkGroups = mustHaveStudyResourcePlan.getByRole('list', {
    name: 'Ancient scroll covered perk groups',
  })
  const mustHaveStudyResourceRowKinds = await mustHaveStudyResourcePlan
    .getByTestId('detail-study-resource-plan-row')
    .evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('data-resource-kind')).filter(Boolean),
    )
  const berserkerStudyResourceTile = ancientScrollCoveredPerkGroups
    .getByTestId('planner-group-card')
    .filter({ hasText: 'Berserker' })
  const berserkerStudyResourceTileIcons = berserkerStudyResourceTile.getByTestId(
    'planner-group-option-icon',
  )
  const berserkerStudyResourceTileMarker = berserkerStudyResourceTile.getByRole('button', {
    name: 'Learnable using an ancient scroll',
  })
  const muscularityCoveredPerkPill = berserkerStudyResourceTile.getByRole('button', {
    name: 'Muscularity',
  })
  const muscularityCoveredPerkIcon = muscularityCoveredPerkPill.getByTestId('planner-pill-icon')

  expect(mustHaveStudyResourceRowKinds).toEqual(['book', 'scroll'])
  await expect(berserkerStudyResourceTile).toBeVisible()
  await page.getByRole('button', { name: 'Expand category Magic' }).click()

  const magicCategoryButton = page.getByRole('button', { name: 'Enable category Magic' })
  const berserkerSidebarGroupButton = getSidebarPerkGroupButton(page, 'Berserker')

  await berserkerStudyResourceTileMarker.hover()

  await expect(magicCategoryButton).toHaveAttribute('data-highlighted', 'true')
  await expect(berserkerSidebarGroupButton).toHaveAttribute('data-highlighted', 'true')
  await expect(berserkerStudyResourceTileIcons).toHaveCount(2)
  await expect(berserkerStudyResourceTileIcons.nth(1)).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/items/trade/scroll.png', 24),
  )
  const studyResourceIconMetrics = await studyResourcePlan.evaluate((plan) =>
    [...plan.querySelectorAll('[data-testid="planner-group-option-icon"]')].map((element) => {
      const rectangle = element.getBoundingClientRect()

      return {
        height: rectangle.height,
        label: element.getAttribute('alt'),
        width: rectangle.width,
      }
    }),
  )

  expect(studyResourceIconMetrics.length).toBeGreaterThan(0)

  for (const iconMetric of studyResourceIconMetrics) {
    expect(iconMetric.width, `${iconMetric.label} width`).toBeGreaterThanOrEqual(20)
    expect(iconMetric.width, `${iconMetric.label} width`).toBeLessThanOrEqual(32)
    expect(iconMetric.height, `${iconMetric.label} height`).toBeGreaterThanOrEqual(20)
    expect(iconMetric.height, `${iconMetric.label} height`).toBeLessThanOrEqual(32)
  }
  await expect(berserkerStudyResourceTile.getByRole('button', { name: 'Brawny' })).toBeVisible()
  await expect(berserkerStudyResourceTile.getByRole('button', { name: 'Colossus' })).toBeVisible()
  await expect(muscularityCoveredPerkPill).toBeVisible()
  await expect(muscularityCoveredPerkIcon).toBeVisible()
  await expectImageToLoad(muscularityCoveredPerkIcon)
  await muscularityCoveredPerkPill.hover()
  await expect(muscularityCoveredPerkPill).toHaveAttribute('data-tooltip-pending', 'true', {
    timeout: buildPerkTooltipPreviewTimeoutMs,
  })
  await expect(page.getByTestId('build-perk-tooltip')).toBeVisible({
    timeout: buildPerkTooltipPreviewTimeoutMs,
  })
  await page.mouse.move(1, 1)
  await expect(page.getByTestId('build-perk-tooltip')).toHaveCount(0)
  await expect(studyResourcePlan.getByText('Heavy Armor')).toHaveCount(0)
})

test('explains the reported Ranger full build chance from remaining native rows', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, reportedRangerChanceExplanationBuildUrl, {
    height: 720,
    width: 900,
  })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expectBackgroundFitCalculationComplete(getBackgroundFitPanel(page))

  const detailPanel = getDetailPanel(page)
  const chanceExplanation = detailPanel.getByTestId('detail-chance-explanation')
  const chanceExplanationToggle = chanceExplanation.getByRole('button', {
    name: 'How chances combine',
  })
  const matchedPerkGroupsRegion = detailPanel.getByRole('region', { name: 'Matched perk groups' })
  const mustHaveMatchColumn = matchedPerkGroupsRegion.locator(
    '[data-requirement-scope="must-have"]',
  )
  const optionalMatchColumn = matchedPerkGroupsRegion.locator('[data-requirement-scope="optional"]')

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Warden' })).toBeVisible()
  await expect(chanceExplanation).toBeVisible()
  await expect(chanceExplanationToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(chanceExplanation.getByTestId('detail-chance-explanation-scope')).toHaveCount(0)

  const layoutMetrics = await matchedPerkGroupsRegion.evaluate((region) => {
    const explanation = region.querySelector('[data-testid="detail-chance-explanation"]')
    const mustHaveColumn = region.querySelector('[data-requirement-scope="must-have"]')
    const optionalColumn = region.querySelector('[data-requirement-scope="optional"]')

    if (
      !(explanation instanceof HTMLElement) ||
      !(mustHaveColumn instanceof HTMLElement) ||
      !(optionalColumn instanceof HTMLElement)
    ) {
      return null
    }

    return {
      explanationTop: explanation.getBoundingClientRect().top,
      mustHaveBottom: mustHaveColumn.getBoundingClientRect().bottom,
      optionalBottom: optionalColumn.getBoundingClientRect().bottom,
    }
  })

  expect(layoutMetrics).not.toBeNull()
  expect(layoutMetrics!.explanationTop).toBeGreaterThanOrEqual(layoutMetrics!.mustHaveBottom - 1)
  expect(layoutMetrics!.explanationTop).toBeGreaterThanOrEqual(layoutMetrics!.optionalBottom - 1)

  await expect(mustHaveMatchColumn).toBeVisible()
  await expect(optionalMatchColumn).toBeVisible()
  await chanceExplanationToggle.click()
  await expect(chanceExplanationToggle).toHaveAttribute('aria-expanded', 'true')

  const fullBuildScope = chanceExplanation
    .getByTestId('detail-chance-explanation-scope')
    .filter({ hasText: 'Full build chance' })

  await expect(fullBuildScope).toContainText('Native roll details')
  await expect(fullBuildScope).toContainText('Chance math')
  await expect(fullBuildScope).toContainText('Ancient scroll')
  await expect(fullBuildScope).not.toContainText('Greed')
  await expect(fullBuildScope.getByTestId('detail-chance-explanation-native-match')).toHaveCount(0)
})

test('keeps reported Hunter must-have expressions scoped to must-have rows', async ({ page }) => {
  await gotoBuildPlannerUrl(page, reportedHunterChanceExplanationBuildUrl, {
    height: 720,
    width: 900,
  })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expectBackgroundFitCalculationComplete(getBackgroundFitPanel(page))

  const detailPanel = getDetailPanel(page)
  const chanceExplanation = detailPanel.getByTestId('detail-chance-explanation')
  const chanceExplanationToggle = chanceExplanation.getByRole('button', {
    name: 'How chances combine',
  })

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Hunter' })).toBeVisible()
  await chanceExplanationToggle.click()

  const mustHaveScope = chanceExplanation
    .getByTestId('detail-chance-explanation-scope')
    .filter({ hasText: 'Must-have chance' })

  await expect(mustHaveScope).toContainText('Native roll details')
  await expect(mustHaveScope).toContainText(
    'no random native group is required, so the chance is 100%',
  )
  await expect(mustHaveScope.getByTestId('detail-chance-native-roll-path')).toHaveCount(0)
  await expect(mustHaveScope.getByTestId('detail-chance-explanation-native-match')).toHaveCount(0)
})

test('detail history buttons stay inside page detail history', async ({ page }) => {
  await page.goto('about:blank')
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Berserk')
  await inspectPerkFromResults(page, 'Berserk')

  const detailPanel = getDetailPanel(page)
  const previousDetailButton = detailPanel.getByRole('button', { name: 'Show previous detail' })
  const nextDetailButton = detailPanel.getByRole('button', { name: 'Show next detail' })
  const buildToggleButton = detailPanel.getByRole('button', { name: 'Add Berserk to build' })
  const buildToggleControl = detailPanel.getByTestId('build-toggle-requirement-button')

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Berserk' })).toBeVisible()
  await expect(previousDetailButton).toBeVisible()
  await expect(nextDetailButton).toBeVisible()
  await expect(previousDetailButton).toBeDisabled()
  await expect(nextDetailButton).toBeDisabled()
  await expect(buildToggleButton).toBeVisible()
  await expect(detailPanel.getByRole('button', { name: 'Add Berserk as optional' })).toBeVisible()
  const detailActionButtonSizes = await Promise.all(
    [previousDetailButton, nextDetailButton, buildToggleControl].map((button) =>
      button.evaluate((element) => {
        const rectangle = element.getBoundingClientRect()

        return {
          height: Math.round(rectangle.height),
          width: Math.round(rectangle.width),
        }
      }),
    ),
  )

  expect(detailActionButtonSizes[2].height).toEqual(detailActionButtonSizes[0].height)
  expect(detailActionButtonSizes[2].width).toBeGreaterThan(detailActionButtonSizes[0].width)
  expect(detailActionButtonSizes[2].width).toBeLessThan(
    detailActionButtonSizes[0].width + detailActionButtonSizes[1].width,
  )
  const detailActionButtonLayout = await Promise.all(
    [previousDetailButton, nextDetailButton, buildToggleControl].map((button) =>
      button.evaluate((element) => {
        const rectangle = element.getBoundingClientRect()

        return {
          bottom: rectangle.bottom,
          top: rectangle.top,
        }
      }),
    ),
  )
  const arrowsBottom = Math.max(
    detailActionButtonLayout[0].bottom,
    detailActionButtonLayout[1].bottom,
  )

  expect(detailActionButtonLayout[2].top).toBeGreaterThanOrEqual(arrowsBottom)

  await searchPerks(page, 'Hold Out')
  await inspectPerkFromResults(page, 'Hold Out')
  await detailPanel.getByRole('button', { name: 'Select perk group Tenacious' }).click()

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Hold Out' })).toBeVisible()
  await expect(page.getByLabel('Search perks')).toHaveValue('')
  await expect(previousDetailButton).toBeEnabled()
  await expect(nextDetailButton).toBeDisabled()

  await previousDetailButton.click()

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Berserk' })).toBeVisible()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Hold Out' })).toHaveCount(0)
  await expect(previousDetailButton).toBeDisabled()
  await expect(nextDetailButton).toBeEnabled()

  await nextDetailButton.click()

  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Hold Out' })).toBeVisible()
  await expect(previousDetailButton).toBeEnabled()
  await expect(nextDetailButton).toBeDisabled()
})

test('plans a background-specific favoured enemy and a profession unlocked by a known skill', async ({
  page,
}) => {
  await gotoBuildPlanner(page)
  await page.getByRole('button', { name: 'Professions', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  await expect(dialog).toContainText('Known at recruitment: Crafting')
  await dialog.getByRole('button', { name: 'Woodworking', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Planned professions (1 point)' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Undo last choice' }).click()
  await dialog
    .getByRole('combobox', { name: 'Background', exact: true })
    .selectOption('AdventurousNoble')
  await expect(dialog.getByRole('button', { name: 'Favoured Enemy - Civilization' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('restores a profession link and ignores duplicate or unreachable choices', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(
    page,
    '/#profession-background=Apprentice&root=Invalid&plan=Invalid,LegendWoodworking,LegendWoodworking',
  )
  const dialog = page.getByRole('dialog', { name: 'Profession planner' })
  await expect(dialog.getByRole('heading', { name: 'Planned professions (1 point)' })).toBeVisible()
  await expect(dialog.getByRole('listitem').filter({ hasText: /^Woodworking$/ })).toHaveCount(1)
})

test('shows inferred random-fill background sources with calculated chance', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Alert')
  await inspectPerkFromResults(page, 'Alert')

  const backgroundSourcesSection = page
    .getByTestId('detail-section')
    .filter({ has: page.getByRole('heading', { level: 3, name: 'Background sources' }) })
  const hedgeKnightBackgroundSourceRow = backgroundSourcesSection.locator('li').filter({
    hasText: /Hedge Knight/,
  })

  await expect(page.getByRole('heading', { level: 2, name: 'Alert' })).toBeVisible()
  await expect(hedgeKnightBackgroundSourceRow.getByText('14.3% chance')).toBeVisible()
  await expect(backgroundSourcesSection.getByText('Traits / Calm')).toHaveCount(0)
})

test('merges background sources with the same probability across perk groups', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Prayer of Hope')
  await inspectPerkFromResults(page, 'Prayer of Hope')

  const backgroundSourcesSection = page
    .getByTestId('detail-section')
    .filter({ has: page.getByRole('heading', { level: 3, name: 'Background sources' }) })
  const guaranteedBackgroundSourceRows = backgroundSourcesSection
    .locator('li')
    .filter({ has: page.getByTestId('detail-badge').getByText('Guaranteed', { exact: true }) })
  const daytalerBackgroundSourceRow = backgroundSourcesSection.locator('li').filter({
    has: page.getByTestId('detail-background-source-names').getByText('Daytaler', { exact: true }),
  })
  const roundedChanceBackgroundSourceRows = backgroundSourcesSection.locator('li').filter({
    has: page.getByTestId('detail-badge').getByText('0.11% chance', { exact: true }),
  })

  await expect(page.getByRole('heading', { level: 2, name: 'Prayer of Hope' })).toBeVisible()
  await expect(guaranteedBackgroundSourceRows).toHaveCount(1)
  await expect(
    guaranteedBackgroundSourceRows
      .getByTestId('detail-background-source-names')
      .getByText(/Battle Sister.*Druid.*Youngblood/i),
  ).toBeVisible()
  await expect(daytalerBackgroundSourceRow.getByText('2.3% chance')).toBeVisible()
  await expect(roundedChanceBackgroundSourceRows).toHaveCount(1)
  await expect(
    roundedChanceBackgroundSourceRows.getByTestId('detail-background-source-names'),
  ).toContainText('Caravan Hand')
  await expect(
    roundedChanceBackgroundSourceRows.getByTestId('detail-background-source-names'),
  ).toContainText('Slave')
  await expect(
    roundedChanceBackgroundSourceRows.getByTestId('detail-background-source-names'),
  ).toContainText('Retired Soldier')
  await expect(backgroundSourcesSection.getByText('Class / Faith')).toHaveCount(0)
  await expect(backgroundSourcesSection.getByText('Magic / Druidic Arts')).toHaveCount(0)
})

test('sorts background sources from guaranteed to lowest chance', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Alert')
  await inspectPerkFromResults(page, 'Alert')

  const backgroundSourcesSection = page
    .getByTestId('detail-section')
    .filter({ has: page.getByRole('heading', { level: 3, name: 'Background sources' }) })
  const probabilityLabels = await backgroundSourcesSection
    .getByTestId('detail-badge')
    .allTextContents()
  const probabilities = probabilityLabels.map(readBackgroundSourceProbabilityLabel)

  expect(probabilities.length).toBeGreaterThan(1)

  for (let index = 1; index < probabilities.length; index += 1) {
    expect(probabilities[index - 1]).toBeGreaterThanOrEqual(probabilities[index])
  }
})

test('keeps raw perk group flavour strings out of perk detail content', async ({ page }) => {
  await gotoBuildPlanner(page)

  await searchPerks(page, 'Clarity')
  await inspectPerkFromResults(page, 'Clarity')

  const perkGroupPlacementSection = page
    .getByTestId('detail-section')
    .filter({ has: page.getByRole('heading', { level: 3, name: 'Perk group placement' }) })
  const civilizationPlacementTile = perkGroupPlacementSection
    .getByTestId('planner-group-card')
    .filter({ hasText: 'Calm' })

  await expect(civilizationPlacementTile).toHaveAttribute('data-testid', 'planner-group-card')
  await expect(
    civilizationPlacementTile.getByRole('img', { name: 'Calm perk group icon' }),
  ).toBeVisible()
  await expect(civilizationPlacementTile.getByTestId('detail-placement-tier-badge')).toHaveText(
    'Tier 5',
  )
  await expect(civilizationPlacementTile.getByRole('button', { name: 'Clarity' })).toBeVisible()
  await expect(perkGroupPlacementSection.getByText('is calm')).toHaveCount(0)

  await civilizationPlacementTile.getByRole('button', { name: 'Select perk group Calm' }).click()

  await expect(page.getByLabel('Search perks')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Disable category Traits' })).toBeVisible()
  await expect(getSidebarPerkGroupButton(page, 'Calm')).toHaveAttribute('aria-pressed', 'true')

  await civilizationPlacementTile.getByRole('button', { name: 'Select perk group Calm' }).click()

  await expect(getSidebarPerkGroupButton(page, 'Calm')).toHaveAttribute('aria-pressed', 'true')
  await expect(
    getDetailPanel(page).getByRole('heading', { name: 'Clarity', exact: true }),
  ).toBeVisible()
})
