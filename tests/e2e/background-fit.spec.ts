import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  addPerkToBuildFromResults,
  backgroundFitCalculationTimeoutMs,
  buildPerkTooltipPreviewTimeoutMs,
  collectVirtualizedTextContentInScrollContainer,
  enableCategory,
  ensureBackgroundFitPanelExpanded,
  expectBackgroundFitCalculationComplete,
  expectLocatorVisibleInVirtualizedScrollContainer,
  expectViewportLocked,
  getBackgroundFitPanel,
  getGameIconImageCdnSrcPattern,
  getBuildPerksBar,
  getBuildIndividualGroupsList,
  getDetailPanel,
  getRequiredLocatorBoundingBox,
  getResultsList,
  getSidebarPerkGroupButton,
  gotoBuildPlanner,
  gotoBuildPlannerUrl,
  mediumBuildPlannerViewport,
  searchPerks,
  selectPerkGroup,
} from './support/build-planner-page'

const denseSharedBuildUrl =
  '/?build=Student,Muscularity,Battle+Forged,Immovable+Object,Brawny,Steadfast,Steel+Brow,Perfect+Fit,Axe+Mastery,Battle+Flow,Balance,Mind+over+Body,Lone+Wolf,Last+Stand,Berserk,Killing+Frenzy,Swagger,Rebound,Fortified+Mind,Hold+Out,Underdog,Assured+Conquest'
const denseSharedBuildSearchBackgroundName = 'Disowned Noble'
const denseSharedBuildSearchBackgroundQuery = 'disowned'
const apprenticeAlertDetailUrl =
  '/?detail=background&background=background.apprentice&background-source=apprentice&build=Alert'

async function openFirstApprenticeOtherNativePerkTooltip(
  page: Page,
): Promise<{ perkName: string; tooltip: Locator }> {
  await gotoBuildPlannerUrl(page, apprenticeAlertDetailUrl, mediumBuildPlannerViewport)
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const detailPanel = getDetailPanel(page)

  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Apprentice' })).toBeVisible()

  const otherNativePerkGroupsToggle = detailPanel.getByTestId('detail-other-perk-groups-toggle')

  await otherNativePerkGroupsToggle.scrollIntoViewIfNeeded()
  await otherNativePerkGroupsToggle.click()

  const otherNativePerkPill = detailPanel
    .getByTestId('detail-other-perk-groups-section')
    .getByTestId('planner-pill')
    .first()

  await expect(otherNativePerkPill).toBeVisible()

  const perkName = ((await otherNativePerkPill.textContent()) ?? '').trim()

  expect(perkName.length).toBeGreaterThan(0)

  await otherNativePerkPill.hover()
  await expect(otherNativePerkPill).toHaveAttribute('data-tooltip-pending', 'true', {
    timeout: buildPerkTooltipPreviewTimeoutMs,
  })

  const tooltip = page.getByTestId('build-perk-tooltip')

  await expect(tooltip).toBeVisible({ timeout: buildPerkTooltipPreviewTimeoutMs })

  return { perkName, tooltip }
}

async function readButtonInteractiveColorStyle(button: Locator) {
  return button.evaluate((buttonElement) => {
    const computedStyle = window.getComputedStyle(buttonElement)

    return {
      backgroundColor: computedStyle.backgroundColor,
      borderColor: computedStyle.borderTopColor,
      color: computedStyle.color,
    }
  })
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

async function expectHighlightedPillBoundaryGap(
  pill: Locator,
  expectedHighlightedText: string,
  boundary: 'after-highlight' | 'before-highlight',
): Promise<void> {
  const highlightedText = pill
    .locator('[data-search-highlight="true"]')
    .filter({ hasText: expectedHighlightedText })

  await expect(highlightedText).toHaveCount(1)
  await expect(highlightedText).toHaveText(expectedHighlightedText, { ignoreCase: true })
  await expect(highlightedText).toBeVisible()

  const boundaryMetrics = await highlightedText.evaluate((highlightedElement, checkedBoundary) => {
    const element = highlightedElement.parentElement

    if (!(element instanceof HTMLElement)) {
      return null
    }

    const childNodes = [...element.childNodes]
    const highlightedNodeIndex = childNodes.indexOf(highlightedElement)
    const highlightedRectangle = highlightedElement.getBoundingClientRect()

    function measureTextRange(textNode: Text, startOffset: number, endOffset: number) {
      const range = document.createRange()
      range.setStart(textNode, startOffset)
      range.setEnd(textNode, endOffset)

      return range.getBoundingClientRect()
    }

    if (checkedBoundary === 'before-highlight') {
      const previousTextNode = childNodes
        .slice(0, highlightedNodeIndex)
        .reverse()
        .find(
          (node): node is Text =>
            node.nodeType === Node.TEXT_NODE && /\s$/u.test(node.textContent ?? ''),
        )
      const previousText = previousTextNode?.textContent ?? ''
      const previousTextEndOffset = previousText.trimEnd().length

      if (!previousTextNode || previousTextEndOffset === 0) {
        return null
      }

      const previousTextRectangle = measureTextRange(previousTextNode, 0, previousTextEndOffset)

      return {
        display: window.getComputedStyle(element).display,
        gap: highlightedRectangle.left - previousTextRectangle.right,
        highlightDisplay: window.getComputedStyle(highlightedElement).display,
        html: element.innerHTML,
        text: element.textContent,
      }
    }

    const nextTextNode = childNodes
      .slice(highlightedNodeIndex + 1)
      .find(
        (node): node is Text =>
          node.nodeType === Node.TEXT_NODE && /^\s/u.test(node.textContent ?? ''),
      )
    const nextText = nextTextNode?.textContent ?? ''
    const nextTextStartOffset = nextText.length - nextText.trimStart().length

    if (!nextTextNode || nextTextStartOffset >= nextText.length) {
      return null
    }

    const nextTextRectangle = measureTextRange(nextTextNode, nextTextStartOffset, nextText.length)

    return {
      display: window.getComputedStyle(element).display,
      gap: nextTextRectangle.left - highlightedRectangle.right,
      highlightDisplay: window.getComputedStyle(highlightedElement).display,
      html: element.innerHTML,
      text: element.textContent,
    }
  }, boundary)

  expect(boundaryMetrics).toEqual(
    expect.objectContaining({
      highlightDisplay: 'inline',
      text: expect.any(String),
    }),
  )
  expect(boundaryMetrics?.display).not.toBe('flex')
  expect(boundaryMetrics?.gap ?? 0).toBeGreaterThan(1)
}

async function getVisibleDisambiguatorLabelsForBackground(
  page: Page,
  backgroundName: string,
): Promise<string[]> {
  return page.evaluate((expectedBackgroundName) => {
    return [...document.querySelectorAll('[data-testid="background-fit-card"]')]
      .filter((cardElement) => {
        const headingElement = cardElement.querySelector('h3')

        return headingElement?.textContent?.trim() === expectedBackgroundName
      })
      .flatMap((cardElement) =>
        [
          ...cardElement.querySelectorAll(
            '[data-testid="background-fit-disambiguator"][data-background-pill-kind="disambiguator"]',
          ),
        ].map((pillElement) => pillElement.textContent?.trim() ?? ''),
      )
      .filter((label) => label.length > 0)
      .sort((firstLabel, secondLabel) => firstLabel.localeCompare(secondLabel))
  }, backgroundName)
}

async function expectLocatorWithinViewport(
  page: Page,
  locator: Locator,
  label: string,
): Promise<void> {
  const locatorBox = await getRequiredLocatorBoundingBox(locator, label)
  const viewport = page.viewportSize()

  expect(viewport).not.toBeNull()
  expect(locatorBox.x).toBeGreaterThanOrEqual(0)
  expect(locatorBox.y).toBeGreaterThanOrEqual(0)
  expect(locatorBox.x + locatorBox.width).toBeLessThanOrEqual(viewport!.width)
  expect(locatorBox.y + locatorBox.height).toBeLessThanOrEqual(viewport!.height)
}

test('adds unpicked perks from the timer-launched perk tooltip', async ({ page }) => {
  test.setTimeout(60_000)

  const mustHaveTooltipState = await openFirstApprenticeOtherNativePerkTooltip(page)

  await expect(
    mustHaveTooltipState.tooltip.getByRole('button', {
      name: `Add ${mustHaveTooltipState.perkName} to build from tooltip`,
    }),
  ).toBeVisible()
  await expect(
    mustHaveTooltipState.tooltip.getByRole('button', {
      name: `Add ${mustHaveTooltipState.perkName} as optional from tooltip`,
    }),
  ).toBeVisible()

  const tooltipActionLayout = await mustHaveTooltipState.tooltip
    .getByTestId('build-perk-tooltip-action')
    .evaluate((actionElement) => {
      const tooltipElement = actionElement.closest('[data-testid="build-perk-tooltip"]')
      const actionRectangle = actionElement.getBoundingClientRect()
      const tooltipRectangle = tooltipElement?.getBoundingClientRect()

      if (!(tooltipElement instanceof HTMLElement) || tooltipRectangle === undefined) {
        return null
      }

      return {
        actionHeight: actionRectangle.height,
        rightGap: tooltipRectangle.right - actionRectangle.right,
        topGap: actionRectangle.top - tooltipRectangle.top,
      }
    })

  expect(tooltipActionLayout).toEqual(
    expect.objectContaining({
      actionHeight: expect.any(Number),
      rightGap: expect.any(Number),
      topGap: expect.any(Number),
    }),
  )
  expect(tooltipActionLayout?.actionHeight ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(34)
  expect(tooltipActionLayout?.rightGap ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(14)
  expect(tooltipActionLayout?.topGap ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(14)

  const addMustHaveFromTooltipButton = mustHaveTooltipState.tooltip.getByRole('button', {
    name: `Add ${mustHaveTooltipState.perkName} to build from tooltip`,
  })

  await expectLocatorWithinViewport(page, addMustHaveFromTooltipButton, 'must-have tooltip button')
  await addMustHaveFromTooltipButton.click()

  await expect(
    getBuildPerksBar(page).getByTestId('planner-slot-perk').filter({
      hasText: mustHaveTooltipState.perkName,
    }),
  ).toHaveAttribute('data-requirement', 'must-have')
  await expect(page.getByTestId('build-perk-tooltip')).toHaveCount(0)

  const optionalTooltipState = await openFirstApprenticeOtherNativePerkTooltip(page)

  const addOptionalFromTooltipButton = optionalTooltipState.tooltip.getByRole('button', {
    name: `Add ${optionalTooltipState.perkName} as optional from tooltip`,
  })

  await expectLocatorWithinViewport(page, addOptionalFromTooltipButton, 'optional tooltip button')
  await addOptionalFromTooltipButton.click()

  await expect(
    getBuildPerksBar(page).getByTestId('planner-slot-perk').filter({
      hasText: optionalTooltipState.perkName,
    }),
  ).toHaveAttribute('data-requirement', 'optional')
  await expect(page.getByTestId('build-perk-tooltip')).toHaveCount(0)
})

test('removes picked perks from the timer-launched perk tooltip', async ({ page }) => {
  await gotoBuildPlannerUrl(page, '/?build=Clarity', mediumBuildPlannerViewport)
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()

  const pickedPerkTile = getBuildPerksBar(page).getByTestId('planner-slot-perk').filter({
    hasText: 'Clarity',
  })

  await expect(pickedPerkTile).toBeVisible()
  await pickedPerkTile.hover()
  await expect(pickedPerkTile).toHaveAttribute('data-tooltip-pending', 'true', {
    timeout: buildPerkTooltipPreviewTimeoutMs,
  })

  const tooltip = page.getByTestId('build-perk-tooltip')
  const removeButton = tooltip.getByRole('button', {
    name: 'Remove Clarity from build from tooltip',
  })

  await expect(tooltip).toBeVisible({ timeout: buildPerkTooltipPreviewTimeoutMs })
  const removeButtonStyleBeforeHover = await readButtonInteractiveColorStyle(removeButton)
  const removeButtonStyleKeyBeforeHover = JSON.stringify(removeButtonStyleBeforeHover)

  await removeButton.hover()
  await expect
    .poll(async () => JSON.stringify(await readButtonInteractiveColorStyle(removeButton)))
    .not.toBe(removeButtonStyleKeyBeforeHover)

  const removeButtonStyleAfterHover = await readButtonInteractiveColorStyle(removeButton)

  expect(removeButtonStyleAfterHover.color).not.toBe(removeButtonStyleBeforeHover.color)

  await removeButton.click()
  await expect(pickedPerkTile).toHaveCount(0)
  await expect(getBuildPerksBar(page).getByText('Pick a perk to start')).toBeVisible()
})

test('keeps picked search-result remove controls visibly interactive on hover', async ({
  page,
}) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)
  await searchPerks(page, 'Clarity')
  await addPerkToBuildFromResults(page, 'Clarity')

  const resultsList = getResultsList(page)
  const removeButton = resultsList.getByRole('button', {
    name: 'Remove Clarity from build from results',
  })
  const removeButtonStyleBeforeHover = await readButtonInteractiveColorStyle(removeButton)
  const removeButtonStyleKeyBeforeHover = JSON.stringify(removeButtonStyleBeforeHover)

  await removeButton.hover()
  await expect
    .poll(async () => JSON.stringify(await readButtonInteractiveColorStyle(removeButton)))
    .not.toBe(removeButtonStyleKeyBeforeHover)

  const removeButtonStyleAfterHover = await readButtonInteractiveColorStyle(removeButton)

  expect(removeButtonStyleAfterHover.color).not.toBe(removeButtonStyleBeforeHover.color)
})

test('shows the background fit panel for a picked build and keeps the shell viewport-locked', async ({
  page,
}) => {
  test.setTimeout(60_000)

  await gotoBuildPlanner(page, { height: 768, width: 1366 })
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const detailPanel = getDetailPanel(page)
  const backgroundFitResultsScroll = backgroundFitPanel.getByTestId('background-fit-panel-body')
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')
  const apprenticeCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: 'Apprentice' })
    .first()

  await expect(backgroundFitPanel).toBeVisible()
  const backgroundFitRailButton = backgroundFitPanel.getByRole('button', {
    name: 'Expand background fit',
  })
  const categoryFiltersRailButton = page.getByRole('button', { name: 'Collapse category filters' })

  await expect(backgroundFitRailButton).toHaveAttribute('aria-expanded', 'false')
  await expect(backgroundFitRailButton).toHaveCSS('cursor', 'pointer')
  await expect(categoryFiltersRailButton).toHaveCSS('cursor', 'pointer')
  await backgroundFitRailButton.click()
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Collapse background fit' }),
  ).toHaveAttribute('aria-expanded', 'true')
  const backgroundFitProgressBar = backgroundFitPanel.getByRole('progressbar', {
    name: 'Background fit progress',
  })

  await expect(backgroundFitProgressBar).toBeVisible()
  await expect
    .poll(
      async () => {
        const checkedBackgroundCount = await backgroundFitProgressBar.getAttribute('aria-valuenow')
        const totalBackgroundCount = await backgroundFitProgressBar.getAttribute('aria-valuemax')

        return checkedBackgroundCount === totalBackgroundCount
          ? 'complete'
          : `${checkedBackgroundCount}/${totalBackgroundCount}`
      },
      { timeout: backgroundFitCalculationTimeoutMs },
    )
    .toBe('complete')
  await expect(backgroundFitProgressBar).toBeVisible()
  const backgroundFitRankingSummary = backgroundFitPanel.getByTestId(
    'background-fit-ranking-summary',
  )

  await expect(backgroundFitRankingSummary).toBeVisible()
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Inspect background Apprentice' }),
  ).toBeVisible()
  const loadingLayout = await backgroundFitPanel.evaluate((backgroundFitPanelElement) => {
    const rankingSummary = backgroundFitPanelElement.querySelector(
      '[data-testid="background-fit-ranking-summary"]',
    )
    const loadingState = backgroundFitPanelElement.querySelector(
      '[data-testid="background-fit-loading-slot"]',
    )
    const firstBackgroundCard = backgroundFitPanelElement.querySelector(
      '[data-testid="background-fit-card"]',
    )

    if (
      !(rankingSummary instanceof HTMLElement) ||
      !(loadingState instanceof HTMLElement) ||
      !(firstBackgroundCard instanceof HTMLElement)
    ) {
      return null
    }

    const rankingSummaryRectangle = rankingSummary.getBoundingClientRect()
    const loadingStateRectangle = loadingState.getBoundingClientRect()
    const firstBackgroundCardRectangle = firstBackgroundCard.getBoundingClientRect()

    return {
      firstBackgroundCardTop: firstBackgroundCardRectangle.top,
      loadingStateBottom: loadingStateRectangle.bottom,
      loadingStateTop: loadingStateRectangle.top,
      rankingSummaryTop: rankingSummaryRectangle.top,
    }
  })

  expect(loadingLayout).not.toBeNull()
  expect(
    Math.abs(loadingLayout!.loadingStateTop - loadingLayout!.rankingSummaryTop),
  ).toBeLessThanOrEqual(1)
  expect(loadingLayout!.loadingStateBottom).toBeLessThanOrEqual(
    loadingLayout!.firstBackgroundCardTop,
  )
  const apprenticeBackgroundIcon = apprenticeCard.getByRole('img', {
    name: 'Apprentice background icon',
  })

  await expect(apprenticeBackgroundIcon).toBeVisible()
  await expect(apprenticeBackgroundIcon).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/backgrounds/background_40.png', 32),
  )
  await expect
    .poll(async () =>
      apprenticeBackgroundIcon.evaluate((element) =>
        element instanceof HTMLImageElement ? element.naturalWidth : 0,
      ),
    )
    .toBeGreaterThan(0)
  const apprenticeSummaryMetrics = apprenticeCard.getByTestId('background-fit-summary-metric')

  await expect(apprenticeCard.getByTestId('background-fit-summary-value')).toHaveText([
    '100%',
    '1/1',
    '1/1',
  ])
  await expect(apprenticeCard.getByTestId('background-fit-summary-label')).toHaveText([
    'Must-have build chance',
    'Expected must-have perks pickable',
    'Guaranteed perks pickable',
  ])
  await expect(apprenticeCard.getByTestId('background-fit-accordion-summary-row')).toHaveCount(1)
  await expect(apprenticeCard).not.toHaveAttribute('title', /.+/)
  const metricTableGeometry = await apprenticeCard
    .getByTestId('background-fit-summary-table')
    .evaluate((metricTable) => {
      const metricRows = [
        ...metricTable.querySelectorAll('[data-testid="background-fit-summary-metric"]'),
      ]
      const metricLabels = [
        ...metricTable.querySelectorAll('[data-testid="background-fit-summary-label"]'),
      ]
      const metricValues = [
        ...metricTable.querySelectorAll('[data-testid="background-fit-summary-value"]'),
      ]
      const metricIconCells = [
        ...metricTable.querySelectorAll('[data-testid="background-fit-summary-icon-cell"]'),
      ]
      const metricMustHaveIcons = [
        ...metricTable.querySelectorAll('[data-testid="background-fit-summary-must-have-icon"]'),
      ]
      const metricTableRectangle = metricTable.getBoundingClientRect()
      const iconCellLeftOffsets = metricIconCells.map((metricIconCell) =>
        Math.round(metricIconCell.getBoundingClientRect().left - metricTableRectangle.left),
      )
      const iconCellWidths = metricIconCells.map((metricIconCell) =>
        Math.round(metricIconCell.getBoundingClientRect().width),
      )
      const mustHaveIconCenterDeltas = metricMustHaveIcons.map((metricMustHaveIcon) => {
        const metricMustHaveIconRectangle = metricMustHaveIcon.getBoundingClientRect()
        const metricIconCellRectangle = metricMustHaveIcon
          .closest('[data-testid="background-fit-summary-icon-cell"]')
          ?.getBoundingClientRect()

        return metricIconCellRectangle
          ? Math.abs(
              metricMustHaveIconRectangle.top +
                metricMustHaveIconRectangle.height / 2 -
                (metricIconCellRectangle.top + metricIconCellRectangle.height / 2),
            )
          : Number.POSITIVE_INFINITY
      })
      const mustHaveIconWidths = metricMustHaveIcons.map((metricMustHaveIcon) =>
        Math.round(metricMustHaveIcon.getBoundingClientRect().width),
      )
      const labelLeftOffsets = metricLabels.map((metricLabel) =>
        Math.round(metricLabel.getBoundingClientRect().left - metricTableRectangle.left),
      )
      const valueLeftOffsets = metricValues.map((metricValue) =>
        Math.round(metricValue.getBoundingClientRect().left - metricTableRectangle.left),
      )

      return {
        headerCount: metricTable.querySelectorAll('th, thead').length,
        mustHaveIconLabels: metricMustHaveIcons.map(
          (metricMustHaveIcon) =>
            metricMustHaveIcon
              .closest('[data-testid="background-fit-summary-metric"]')
              ?.querySelector('[data-testid="background-fit-summary-label"]')?.textContent ?? '',
        ),
        iconCellLeftOffsets,
        iconCellWidths,
        isLabelBeforeValue: metricRows.every((metricRow) => {
          const metricLabel = metricRow.querySelector(
            '[data-testid="background-fit-summary-label"]',
          )
          const metricValue = metricRow.querySelector(
            '[data-testid="background-fit-summary-value"]',
          )

          return (
            metricLabel !== null &&
            metricValue !== null &&
            (metricLabel.compareDocumentPosition(metricValue) &
              Node.DOCUMENT_POSITION_FOLLOWING) !==
              0
          )
        }),
        labelTextAligns: metricLabels.map(
          (metricLabel) => window.getComputedStyle(metricLabel).textAlign,
        ),
        labelLeftOffsets,
        mustHaveIconCenterDeltas,
        rowBorderTopWidths: metricRows.map(
          (metricRow) => window.getComputedStyle(metricRow).borderTopWidth,
        ),
        valueFontWeights: metricValues.map(
          (metricValue) => window.getComputedStyle(metricValue).fontWeight,
        ),
        valueLeftOffsets,
        mustHaveIconWidths,
        valueTextAligns: metricValues.map(
          (metricValue) => window.getComputedStyle(metricValue).textAlign,
        ),
      }
    })
  const expectedBuildPerksBadge = apprenticeSummaryMetrics.filter({
    hasText: /Expected must-have perks pickable\s*1\/1/i,
  })
  const guaranteedBuildPerksBadge = apprenticeSummaryMetrics.filter({
    hasText: /Guaranteed perks pickable\s*1\/1/i,
  })
  const fullBuildBadges = apprenticeSummaryMetrics.filter({ hasText: /Full build chance/i })
  const mustHaveBuildBadge = apprenticeSummaryMetrics
    .filter({ hasText: /Must-have build chance\s*100%/i })
    .first()

  expect(metricTableGeometry.headerCount).toBe(0)
  expect(metricTableGeometry.mustHaveIconLabels).toEqual([
    'Must-have build chance',
    'Expected must-have perks pickable',
  ])
  expect(metricTableGeometry.iconCellLeftOffsets).toEqual([
    metricTableGeometry.iconCellLeftOffsets[0],
    metricTableGeometry.iconCellLeftOffsets[0],
    metricTableGeometry.iconCellLeftOffsets[0],
  ])
  expect(metricTableGeometry.iconCellWidths.every((iconCellWidth) => iconCellWidth > 0)).toBe(true)
  expect(
    metricTableGeometry.mustHaveIconWidths.every(
      (mustHaveIconWidth) =>
        mustHaveIconWidth > 0 && mustHaveIconWidth < metricTableGeometry.iconCellWidths[0],
    ),
  ).toBe(true)
  expect(
    metricTableGeometry.mustHaveIconCenterDeltas.every(
      (mustHaveIconCenterDelta) => mustHaveIconCenterDelta <= 1,
    ),
  ).toBe(true)
  expect(metricTableGeometry.isLabelBeforeValue).toBe(true)
  expect(metricTableGeometry.labelTextAligns).toEqual(['left', 'left', 'left'])
  expect(metricTableGeometry.labelLeftOffsets).toEqual([
    metricTableGeometry.labelLeftOffsets[0],
    metricTableGeometry.labelLeftOffsets[0],
    metricTableGeometry.labelLeftOffsets[0],
  ])
  expect(metricTableGeometry.rowBorderTopWidths).toEqual(['0px', '1px', '1px'])
  expect(metricTableGeometry.valueFontWeights.every((fontWeight) => Number(fontWeight) < 600)).toBe(
    true,
  )
  expect(metricTableGeometry.valueLeftOffsets).toEqual([
    metricTableGeometry.valueLeftOffsets[0],
    metricTableGeometry.valueLeftOffsets[0],
    metricTableGeometry.valueLeftOffsets[0],
  ])
  expect(metricTableGeometry.valueTextAligns).toEqual(['left', 'left', 'left'])
  await expect(fullBuildBadges).toHaveCount(0)
  await expect(mustHaveBuildBadge).toHaveAttribute('title', /one legal native background roll/i)
  await expect(mustHaveBuildBadge).toHaveAttribute(
    'title',
    /up to one skill book and up to one ancient scroll/i,
  )
  await expect(mustHaveBuildBadge).not.toHaveAttribute('title', /Must-have build chance:/i)
  await expect(expectedBuildPerksBadge).toHaveAttribute(
    'title',
    /average of 1 of 1 must-have picked perks/i,
  )
  await expect(expectedBuildPerksBadge).toHaveAttribute('title', /Alternate perk-group placements/i)
  await expect(expectedBuildPerksBadge).not.toHaveAttribute(
    'title',
    /Expected 1\/1 must-have perks pickable/i,
  )
  await expect(expectedBuildPerksBadge).toHaveAttribute(
    'aria-label',
    /Expected 1\/1 must-have perks pickable/i,
  )
  await expect(expectedBuildPerksBadge).toHaveAttribute(
    'aria-label',
    /average of 1 of 1 must-have picked perks/i,
  )
  await expect(guaranteedBuildPerksBadge).toHaveAttribute('title', /always has/i)
  await expect(guaranteedBuildPerksBadge).toHaveAttribute(
    'title',
    /1 of 1 picked perks in the full build/i,
  )
  await expect(guaranteedBuildPerksBadge).not.toHaveAttribute('title', /Guaranteed 1\/1/i)
  await expect(guaranteedBuildPerksBadge).toHaveAttribute(
    'aria-label',
    /Guaranteed 1\/1 perks pickable/i,
  )
  await expect(
    apprenticeSummaryMetrics.filter({ hasText: /Best native roll covers total perks/i }),
  ).toHaveCount(0)
  await expect(
    apprenticeCard.getByRole('button', { name: /Inspect background Apprentice/ }),
  ).toHaveAttribute('aria-pressed', 'false')
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const backgroundFitPanelBody = document.querySelector(
          '[data-testid="background-fit-panel-body"]',
        ) as HTMLElement | null

        return backgroundFitPanelBody === null
          ? Number.POSITIVE_INFINITY
          : backgroundFitPanelBody.scrollWidth - backgroundFitPanelBody.clientWidth
      }),
    )
    .toBeLessThanOrEqual(1)
  const searchInputTopBeforeBackgroundScroll = await backgroundSearchInput.evaluate(
    (element) => element.getBoundingClientRect().top,
  )

  await backgroundFitResultsScroll.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect
    .poll(async () =>
      backgroundSearchInput.evaluate(
        (element, searchInputTopBeforeScroll) =>
          Math.abs(element.getBoundingClientRect().top - searchInputTopBeforeScroll),
        searchInputTopBeforeBackgroundScroll,
      ),
    )
    .toBeLessThanOrEqual(1)
  await expect(backgroundSearchInput).toBeVisible()
  await backgroundFitResultsScroll.evaluate((element) => {
    element.scrollTop = 0
  })

  await backgroundFitPanel.getByRole('button', { name: 'Inspect background Apprentice' }).click()
  await expect(
    apprenticeCard.getByRole('button', { name: /Inspect background Apprentice/ }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Apprentice' })).toBeVisible()
  await expect(
    detailPanel.getByRole('heading', { level: 3, name: 'Matched perk groups' }),
  ).toBeVisible()
  await expect(
    detailPanel.getByRole('heading', { exact: true, level: 4, name: 'Must-have' }),
  ).toBeVisible()
  await expect(detailPanel.getByRole('img', { name: 'Must-have perk groups' })).toBeVisible()
  await expect(
    detailPanel.getByRole('heading', { exact: true, level: 4, name: 'Optional' }),
  ).toBeVisible()
  const optionalPerkGroupsMarker = detailPanel.getByRole('img', {
    name: 'Optional perk groups',
  })
  await expect(optionalPerkGroupsMarker).toBeVisible()
  await expect(optionalPerkGroupsMarker.locator('svg.lucide-split')).toHaveCount(1)
  await expect(detailPanel.getByText('Must-have study route')).toHaveCount(0)
  await expect(detailPanel.getByText('Additional optional-only study route')).toHaveCount(0)
  const detailVeteranPerkBadges = detailPanel.getByTestId('detail-background-veteran-perk-badge')
  const detailVeteranPerkBadgeCount = await detailVeteranPerkBadges.count()

  expect(detailVeteranPerkBadgeCount).toBeGreaterThan(0)

  for (let badgeIndex = 0; badgeIndex < detailVeteranPerkBadgeCount; badgeIndex += 1) {
    await expect(detailVeteranPerkBadges.nth(badgeIndex)).toHaveCSS('cursor', 'help')
  }

  const axeMatchButton = detailPanel.getByRole('button', { name: 'Select perk group Axe' })
  const axeMatchRow = axeMatchButton.locator(
    'xpath=ancestor::*[@data-testid="planner-group-card"][1]',
  )
  const axePerkPill = detailPanel.getByRole('button', { name: 'Axe Mastery' })
  const axeResultRow = getResultsList(page)
    .getByRole('button', { name: 'Inspect Axe Mastery' })
    .locator('xpath=ancestor::*[@data-testid="perk-row"][1]')
  const axeResultGroupButton = axeResultRow.getByRole('button', {
    name: 'Select perk group Axe',
  })
  const plannerAxeGroupCard = getBuildIndividualGroupsList(page)
    .getByText('Axe', { exact: true })
    .locator('xpath=ancestor::*[@data-testid="planner-group-card"][1]')
  const pickedAxePerkTile = getBuildPerksBar(page)
    .getByTestId('planner-slot-perk')
    .filter({ hasText: 'Axe Mastery' })

  await expect(axeMatchRow).toHaveAttribute('data-testid', 'planner-group-card')
  await expect(axeMatchRow.getByRole('img', { name: 'Axe perk group icon' })).toBeVisible()
  const backgroundMatchIconSize = await axeMatchRow
    .getByRole('img', { name: 'Axe perk group icon' })
    .evaluate((element) => {
      const rectangle = element.getBoundingClientRect()

      return {
        height: rectangle.height,
        width: rectangle.width,
      }
    })
  const resultsPerkGroupIconSize = await axeResultGroupButton
    .getByRole('img', { name: 'Axe perk group icon' })
    .evaluate((element) => {
      const rectangle = element.getBoundingClientRect()

      return {
        height: rectangle.height,
        width: rectangle.width,
      }
    })

  expect(
    Math.abs(backgroundMatchIconSize.height - resultsPerkGroupIconSize.height),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(backgroundMatchIconSize.width - resultsPerkGroupIconSize.width),
  ).toBeLessThanOrEqual(1)
  await expect(axeMatchRow.getByTestId('background-fit-category-badge')).toHaveCount(0)
  await expect(axeMatchRow.getByTestId('planner-slot-category')).toHaveCount(0)
  await expect(axeMatchRow.getByTestId('background-fit-match-probability-badge')).toHaveText(
    'Guaranteed',
  )
  const backgroundMatchTileStyle = await axeMatchRow.evaluate((element) => {
    const computedStyle = window.getComputedStyle(element)

    return {
      backgroundColor: computedStyle.backgroundColor,
      borderColor: computedStyle.borderTopColor,
      borderRadius: computedStyle.borderTopLeftRadius,
    }
  })
  const plannerGroupTileStyle = await plannerAxeGroupCard.evaluate((element) => {
    const computedStyle = window.getComputedStyle(element)

    return {
      backgroundColor: computedStyle.backgroundColor,
      borderColor: computedStyle.borderTopColor,
      borderRadius: computedStyle.borderTopLeftRadius,
    }
  })

  expect(backgroundMatchTileStyle).toEqual(plannerGroupTileStyle)
  await expect(axeMatchRow).not.toContainText(/\/\s*\d+\s+perks?\s*\//)
  await expect(axePerkPill).toBeVisible()
  await expect(axePerkPill).toHaveAttribute('data-tooltip-pending', 'false')
  await axePerkPill.hover()
  await expect(axePerkPill).toHaveAttribute('data-tooltip-pending', 'true', {
    timeout: buildPerkTooltipPreviewTimeoutMs,
  })
  await expect(pickedAxePerkTile).toHaveAttribute('data-highlighted', 'true')
  await expect(pickedAxePerkTile).toHaveAttribute('data-tooltip-pending', 'false')
  const buildPerkTooltip = page.getByTestId('build-perk-tooltip')

  await expect(buildPerkTooltip).toBeVisible({ timeout: buildPerkTooltipPreviewTimeoutMs })
  await expect(axePerkPill).toHaveAttribute('data-tooltip-pending', 'true')
  await expect(pickedAxePerkTile).toHaveAttribute('data-tooltip-pending', 'false')
  await expect(buildPerkTooltip).not.toContainText('Axe Mastery')
  await expect(buildPerkTooltip).toContainText(/Skills build up 25% less Fatigue/i)
  await expect(axeResultGroupButton).toBeVisible()
  await axeResultGroupButton.hover()
  await expect(axeResultGroupButton).toHaveAttribute('data-highlighted', 'true')
  await expect(axeMatchRow).toHaveAttribute('data-highlighted', 'true')
  await expect(plannerAxeGroupCard).toHaveAttribute('data-highlighted', 'true')

  await enableCategory(page, 'Traits')
  await selectPerkGroup(page, 'Calm')
  await searchPerks(page, 'Berserk')

  await axeMatchButton.click()
  await expect(page.getByLabel('Search perks')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Disable category Weapon' })).toBeVisible()
  await expect(getSidebarPerkGroupButton(page, 'Axe')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Enable category Traits' })).toBeVisible()

  await backgroundFitPanel.getByRole('button', { name: 'Collapse background fit' }).click()
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Expand background fit' }),
  ).toHaveAttribute('aria-expanded', 'false')
  await expect(backgroundFitPanel.getByText('Background fit')).toBeVisible()

  await backgroundFitPanel.getByRole('button', { name: 'Expand background fit' }).click()
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Collapse background fit' }),
  ).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: 'Inspect Axe Mastery' }).click()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Axe Mastery' })).toBeVisible()

  await expectViewportLocked(page)
})

test('restores build and detail state with browser back and forward', async ({ page }) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const detailPanel = getDetailPanel(page)

  await expect(page.getByText('1 perk picked.')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('build')).toBe('Axe Mastery')

  await page.goBack()
  await expect(page.getByText('No perks picked yet.')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('build')).toBeNull()

  await page.goForward()
  await expect(page.getByText('1 perk picked.')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('build')).toBe('Axe Mastery')

  const expandBackgroundFitButton = backgroundFitPanel.getByRole('button', {
    name: 'Expand background fit',
  })

  if (await expandBackgroundFitButton.isVisible()) {
    await expandBackgroundFitButton.click()
  }

  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Collapse background fit' }),
  ).toBeVisible()
  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await backgroundFitPanel.getByRole('button', { name: 'Inspect background Apprentice' }).click()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Apprentice' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('detail')).toBe('background')

  await detailPanel.getByRole('button', { name: 'Axe Mastery' }).click()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Axe Mastery' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('detail')).toBe('perk')

  await page.goBack()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Apprentice' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('detail')).toBe('background')
  const restoredBackgroundDetailUrl = page.url()

  await page.goForward()
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Axe Mastery' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('detail')).toBe('perk')

  const sharedPage = await page.context().newPage()

  try {
    await gotoBuildPlannerUrl(sharedPage, restoredBackgroundDetailUrl, mediumBuildPlannerViewport)
    await expect(
      getDetailPanel(sharedPage).getByRole('heading', {
        level: 2,
        name: 'Apprentice',
      }),
    ).toBeVisible()
  } finally {
    await sharedPage.close()
  }
})

test('filters the background fit list with the background search field', async ({ page }) => {
  test.setTimeout(60_000)

  await gotoBuildPlanner(page, mediumBuildPlannerViewport)
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-body')
  const fishermanCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: 'Fisherman' })
    .first()

  await expect(backgroundSearchInput).toBeVisible()
  await expectBackgroundFitCalculationComplete(backgroundFitPanel, {
    shouldObserveProgress: true,
  })
  await expectLocatorVisibleInVirtualizedScrollContainer({
    label: 'Fisherman background fit card',
    page,
    scrollContainer: backgroundFitPanelBody,
    target: fishermanCard,
  })
  await expect(
    fishermanCard.getByTestId('background-fit-summary-value').filter({ hasText: '0.4/1' }),
  ).toBeVisible()
  await expect(
    fishermanCard
      .getByTestId('background-fit-summary-label')
      .filter({ hasText: 'Expected must-have perks pickable' }),
  ).toBeVisible()
  const fishermanExpectedBuildPerksBadge = fishermanCard
    .getByTestId('background-fit-summary-metric')
    .filter({ hasText: /Expected must-have perks pickable\s*0\.4\/1/i })

  await expect(fishermanExpectedBuildPerksBadge).toHaveAttribute(
    'title',
    /average of 0\.4 of 1 must-have picked perks/i,
  )
  await expect(fishermanExpectedBuildPerksBadge).toHaveAttribute(
    'title',
    /Alternate perk-group placements count once per picked perk/i,
  )
  await expect(fishermanExpectedBuildPerksBadge).not.toHaveAttribute(
    'title',
    /Expected 0\.4\/1 must-have perks pickable/i,
  )
  await expect(fishermanExpectedBuildPerksBadge).toHaveAttribute(
    'aria-label',
    /Expected 0\.4\/1 must-have perks pickable/i,
  )
  const fishermanRankBeforeFiltering = await page.evaluate(() => {
    const fishermanCard = [
      ...document.querySelectorAll('[data-testid="background-fit-card"]'),
    ].find(
      (backgroundFitCard) =>
        backgroundFitCard.querySelector('h3')?.textContent?.trim() === 'Fisherman',
    )

    return fishermanCard?.querySelector('[data-testid="background-fit-rank"]')?.textContent ?? null
  })

  expect(fishermanRankBeforeFiltering).toMatch(/^\d+$/)
  await backgroundFitPanelBody.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect
    .poll(async () => backgroundFitPanelBody.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  const backgroundSearchWidthWithScrollbar = await backgroundSearchInput.evaluate(
    (element) => element.getBoundingClientRect().width,
  )

  await backgroundSearchInput.fill('Fisher')
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Clear background search' }),
  ).toBeVisible()
  await expect
    .poll(async () => backgroundFitPanelBody.evaluate((element) => element.scrollTop))
    .toBeLessThanOrEqual(1)
  const fishermanHeading = backgroundFitPanel.getByRole('heading', {
    level: 3,
    name: 'Fisherman',
  })
  const fishermanToggle = backgroundFitPanel.getByRole('button', {
    name: 'Inspect background Fisherman',
  })

  await expect(fishermanHeading).toBeVisible()
  await expect(fishermanToggle).toBeVisible()
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const fishermanCard = [
          ...document.querySelectorAll('[data-testid="background-fit-card"]'),
        ].find(
          (backgroundFitCard) =>
            backgroundFitCard.querySelector('h3')?.textContent?.trim() === 'Fisherman',
        )

        return (
          fishermanCard?.querySelector('[data-testid="background-fit-rank"]')?.textContent ?? null
        )
      }),
    )
    .toBe(fishermanRankBeforeFiltering)
  await expect(backgroundFitPanel.locator('[data-search-highlight="true"]')).toContainText([
    'Fisher',
  ])
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const backgroundFitPanelBody = document.querySelector(
          '[data-testid="background-fit-panel-body"]',
        )
        const fishermanHeading = [
          ...document.querySelectorAll('[data-testid="background-fit-card"] h3'),
        ].find((heading) => heading.textContent?.trim() === 'Fisherman')

        if (
          !(backgroundFitPanelBody instanceof HTMLElement) ||
          !(fishermanHeading instanceof HTMLElement)
        ) {
          return false
        }

        const backgroundFitPanelBodyBox = backgroundFitPanelBody.getBoundingClientRect()
        const fishermanHeadingBox = fishermanHeading.getBoundingClientRect()

        return (
          fishermanHeadingBox.top >= backgroundFitPanelBodyBox.top &&
          fishermanHeadingBox.bottom <= backgroundFitPanelBodyBox.bottom
        )
      })
    })
    .toBe(true)
  await expect
    .poll(async () => backgroundFitPanelBody.evaluate((element) => element.scrollHeight))
    .toBeLessThanOrEqual(220)
  await expect(
    backgroundFitPanel.getByRole('button', {
      name: 'Inspect background Apprentice',
    }),
  ).toHaveCount(0)

  await backgroundSearchInput.fill('zzzz impossible background')
  await expect(
    backgroundFitPanel.getByText('No backgrounds match "zzzz impossible background".'),
  ).toBeVisible()
  await expect
    .poll(async () =>
      backgroundFitPanelBody.evaluate((element) => element.scrollHeight - element.clientHeight),
    )
    .toBeLessThanOrEqual(1)
  const backgroundSearchWidthWithoutScrollbar = await backgroundSearchInput.evaluate(
    (element) => element.getBoundingClientRect().width,
  )

  expect(
    Math.abs(backgroundSearchWidthWithoutScrollbar - backgroundSearchWidthWithScrollbar),
  ).toBeLessThanOrEqual(1)
})

test('serves the Shepherd background icon used by background fit cards', async ({ page }) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await backgroundSearchInput.fill('Shepherd')

  const shepherdCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: 'Shepherd' })
    .first()
  const shepherdBackgroundIcon = shepherdCard.getByRole('img', {
    name: 'Shepherd background icon',
  })

  await expect(shepherdCard.getByRole('heading', { level: 3, name: 'Shepherd' })).toBeVisible()
  await expect(shepherdBackgroundIcon).toHaveAttribute(
    'src',
    getGameIconImageCdnSrcPattern('ui/backgrounds/background_44.png', 32),
  )
  await expectImageToLoad(shepherdBackgroundIcon)
})

test('positions veteran interval pills at the bottom right without reserving table space', async ({
  page,
}, testInfo) => {
  test.slow(
    testInfo.project.name === 'mobile-webkit-iphone',
    'Mobile WebKit background fit worker completion is slower under local concurrency.',
  )

  await gotoBuildPlanner(page, mediumBuildPlannerViewport)
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-body')
  const fishermanCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: 'Fisherman' })
    .first()

  await expectBackgroundFitCalculationComplete(backgroundFitPanel, {
    shouldObserveProgress: true,
  })
  await expectLocatorVisibleInVirtualizedScrollContainer({
    label: 'Fisherman background fit card',
    page,
    scrollContainer: backgroundFitPanelBody,
    target: fishermanCard,
  })

  const veteranBadgeMetrics = await fishermanCard.evaluate((card) => {
    const trigger = card.querySelector('[data-testid="background-fit-card-content"]')
    const headerMain = card.querySelector('[class*="backgroundFitCardHeaderMain"]')
    const metricTable = card.querySelector('[data-testid="background-fit-summary-table"]')
    const metricValues = [...card.querySelectorAll('[data-testid="background-fit-summary-value"]')]
    const rankBadge = card.querySelector('[data-testid="background-fit-rank"]')
    const veteranBadgeGroup = card.querySelector(
      '[data-testid="background-fit-veteran-perk-badges"]',
    )
    const veteranBadges = [
      ...card.querySelectorAll('[data-testid="background-fit-veteran-perk-badge"]'),
    ]

    if (
      !(trigger instanceof HTMLElement) ||
      !(headerMain instanceof HTMLElement) ||
      !(metricTable instanceof HTMLElement) ||
      !(rankBadge instanceof HTMLElement) ||
      !(veteranBadgeGroup instanceof HTMLElement) ||
      veteranBadges.length === 0 ||
      veteranBadges.some((veteranBadge) => !(veteranBadge instanceof HTMLElement)) ||
      metricValues.some((metricValue) => !(metricValue instanceof HTMLElement))
    ) {
      return null
    }

    const triggerRectangle = trigger.getBoundingClientRect()
    const triggerStyle = window.getComputedStyle(trigger)
    const headerMainRectangle = headerMain.getBoundingClientRect()
    const metricTableRectangle = metricTable.getBoundingClientRect()
    const veteranBadgeGroupRectangle = veteranBadgeGroup.getBoundingClientRect()
    const metricValueRight = Math.max(
      ...metricValues.map((metricValue) => metricValue.getBoundingClientRect().right),
    )

    return {
      badgeBottomGap: triggerRectangle.bottom - veteranBadgeGroupRectangle.bottom,
      badgeLeft: veteranBadgeGroupRectangle.left,
      badgeRightGap: triggerRectangle.right - veteranBadgeGroupRectangle.right,
      badgeTop: veteranBadgeGroupRectangle.top,
      headerMainBottom: headerMainRectangle.bottom,
      metricTableRightGap: triggerRectangle.right - metricTableRectangle.right,
      metricValueRight,
      paddingBottom: Number.parseFloat(triggerStyle.paddingBottom),
      paddingRight: Number.parseFloat(triggerStyle.paddingRight),
      rankCursor: window.getComputedStyle(rankBadge).cursor,
      veteranCursors: veteranBadges.map(
        (veteranBadge) => window.getComputedStyle(veteranBadge).cursor,
      ),
    }
  })

  expect(veteranBadgeMetrics).not.toBeNull()
  expect(
    Math.abs(veteranBadgeMetrics!.badgeRightGap - veteranBadgeMetrics!.paddingRight),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(veteranBadgeMetrics!.badgeBottomGap - veteranBadgeMetrics!.paddingBottom),
  ).toBeLessThanOrEqual(1)
  expect(veteranBadgeMetrics!.metricTableRightGap).toBeLessThanOrEqual(
    veteranBadgeMetrics!.paddingRight + 1,
  )
  expect(veteranBadgeMetrics!.badgeLeft).toBeGreaterThan(veteranBadgeMetrics!.metricValueRight + 4)
  expect(veteranBadgeMetrics!.badgeTop).toBeGreaterThanOrEqual(
    veteranBadgeMetrics!.headerMainBottom,
  )
  expect(veteranBadgeMetrics!.rankCursor).toBe('help')
  expect(veteranBadgeMetrics!.veteranCursors).toEqual(
    veteranBadgeMetrics!.veteranCursors.map(() => 'help'),
  )
})

test('filters source backgrounds from the background search menu', async ({ page }) => {
  test.setTimeout(60_000)

  await gotoBuildPlanner(page, mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')
  const filterBackgroundsButton = backgroundFitPanel.getByRole('button', {
    name: 'Filter backgrounds',
  })

  await expect(filterBackgroundsButton).toBeVisible()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'currentColor',
  )
  await expect.poll(() => new URL(page.url()).searchParams.get('origin-backgrounds')).toBeNull()
  await backgroundSearchInput.fill('crusader starting roster')

  const clearBackgroundSearchButton = backgroundFitPanel.getByRole('button', {
    name: 'Clear background search',
  })
  const [clearButtonBox, filterButtonBox] = await Promise.all([
    getRequiredLocatorBoundingBox(clearBackgroundSearchButton, 'clear background search button'),
    getRequiredLocatorBoundingBox(filterBackgroundsButton, 'filter backgrounds button'),
  ])

  expect(clearButtonBox.x).toBeLessThan(filterButtonBox.x)
  await expect(
    backgroundFitPanel.getByText('No backgrounds match "crusader starting roster".'),
  ).toBeVisible({ timeout: backgroundFitCalculationTimeoutMs })

  await filterBackgroundsButton.click()

  const backgroundFiltersGroup = page.getByRole('region', {
    name: 'Background filters',
  })
  const originBackgroundsCheckbox = backgroundFiltersGroup.getByRole('checkbox', {
    name: 'Origin backgrounds',
  })
  const originBackgroundsCheckboxControl = backgroundFiltersGroup.locator(
    'input[data-testid="origin-backgrounds-checkbox"]',
  )
  const originBackgroundsLabel = backgroundFiltersGroup.getByText('Origin backgrounds')
  const backgroundFilterOptions = [
    {
      labelText: 'Origin backgrounds',
      title:
        'Shows backgrounds that are not available from regular recruitment but can be gained from origin starts or origin hiring rosters.',
    },
    {
      labelText: 'Event backgrounds',
      title:
        'Shows backgrounds that are not available from regular recruitment but can be gained from events, contracts, encounters, or settlement situations.',
    },
    {
      labelText: 'Allow a book',
      title:
        'Counts one eligible skill book when checking whether a background can reach the picked build.',
    },
    {
      labelText: 'Allow a scroll',
      title:
        'Counts one eligible ancient scroll when checking whether a background can reach the picked build.',
    },
    {
      labelText: 'Allow two scrolls',
      title:
        'Counts a second ancient scroll when Bright is available and the first scroll is allowed.',
    },
    {
      labelText: 'Perk every 2 veteran levels',
      title:
        'Shows backgrounds that gain 1 perk point every 2 veteran levels after level 12. Random Solo and The Free Company origin overrides are excluded because they cover most backgrounds in the game and cause their starting brothers to use this interval.',
    },
    {
      labelText: 'Perk every 3 veteran levels',
      title: 'Shows backgrounds that gain 1 perk point every 3 veteran levels after level 12.',
    },
    {
      labelText: 'Perk every 4 veteran levels',
      title: 'Shows backgrounds that gain 1 perk point every 4 veteran levels after level 12.',
    },
  ] as const

  await expect(originBackgroundsCheckbox).not.toBeChecked()
  await expect(
    backgroundFiltersGroup.getByRole('checkbox', {
      name: 'Allow a book',
    }),
  ).toBeChecked()
  await expect(
    backgroundFiltersGroup.getByRole('checkbox', {
      name: 'Allow a scroll',
    }),
  ).toBeChecked()

  for (const { labelText, title } of backgroundFilterOptions) {
    const labelRow = backgroundFiltersGroup.locator('label').filter({ hasText: labelText })

    await expect(labelRow).toHaveAttribute('title', title)
    await expect
      .poll(() => labelRow.evaluate((element) => getComputedStyle(element).cursor))
      .toBe('help')
  }

  await expect
    .poll(async () => {
      const checkboxBox = await originBackgroundsCheckboxControl.boundingBox()

      return checkboxBox === null
        ? null
        : {
            height: Math.round(checkboxBox.height),
            width: Math.round(checkboxBox.width),
          }
    })
    .toEqual({
      height: 16,
      width: 16,
    })
  await backgroundFiltersGroup.evaluate((element) => {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  await expect(filterBackgroundsButton).toHaveAttribute('aria-expanded', 'true')
  await expect(originBackgroundsCheckbox).not.toBeChecked()

  await originBackgroundsLabel.click()
  await expect(filterBackgroundsButton).toHaveAttribute('aria-expanded', 'true')
  await expect(
    backgroundFitPanel.getByRole('heading', {
      level: 3,
      name: 'Holy Crusader',
    }),
  ).toBeVisible()
  await expect(originBackgroundsCheckbox).toBeChecked()
  await expect.poll(() => new URL(page.url()).searchParams.get('origin-backgrounds')).toBe('true')
  const holyCrusaderCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: 'Holy Crusader' })
  await expect(holyCrusaderCard.locator('[data-background-pill-kind="origin"]')).toHaveText(
    'Origin',
  )
  await expect(holyCrusaderCard.locator('[data-background-pill-kind="event"]')).toHaveText('Event')
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'currentColor',
  )

  const savedUrl = page.url()
  const sharedPage = await page.context().newPage()

  try {
    await gotoBuildPlannerUrl(sharedPage, savedUrl, mediumBuildPlannerViewport)

    const sharedBackgroundFitPanel = getBackgroundFitPanel(sharedPage)
    const sharedFilterBackgroundsButton = sharedBackgroundFitPanel.getByRole('button', {
      name: 'Filter backgrounds',
    })
    const sharedBackgroundFitPanelBody = sharedBackgroundFitPanel.getByTestId(
      'background-fit-panel-body',
    )

    await expect(sharedPage.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
    await expectLocatorVisibleInVirtualizedScrollContainer({
      label: 'Holy Crusader origin background',
      maximumScrollStepCount: 260,
      page: sharedPage,
      scrollContainer: sharedBackgroundFitPanelBody,
      target: sharedBackgroundFitPanel.getByRole('heading', {
        level: 3,
        name: 'Holy Crusader',
      }),
    })
    await sharedFilterBackgroundsButton.click()
    const sharedBackgroundFiltersGroup = sharedPage.getByRole('region', {
      name: 'Background filters',
    })

    await expect(
      sharedBackgroundFiltersGroup.getByRole('checkbox', {
        name: 'Origin backgrounds',
      }),
    ).toBeChecked()
  } finally {
    await sharedPage.close()
  }

  await originBackgroundsLabel.click()
  await expect(filterBackgroundsButton).toHaveAttribute('aria-expanded', 'true')
  await expect(originBackgroundsCheckbox).not.toBeChecked()
  await expect.poll(() => new URL(page.url()).searchParams.get('origin-backgrounds')).toBeNull()
  await expect(
    backgroundFitPanel.getByText('No backgrounds match "crusader starting roster".'),
  ).toBeVisible()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'currentColor',
  )

  await backgroundFiltersGroup
    .getByRole('checkbox', { name: 'Perk every 3 veteran levels' })
    .uncheck()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'currentColor',
  )
  await backgroundFiltersGroup
    .getByRole('checkbox', { name: 'Perk every 3 veteran levels' })
    .check()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'currentColor',
  )
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a book' }).uncheck()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a book' }).check()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a scroll' }).uncheck()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a scroll' }).check()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow two scrolls' }).check()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow two scrolls' }).uncheck()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'true')

  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a book' }).uncheck()
  await backgroundFiltersGroup.getByRole('checkbox', { name: 'Allow a scroll' }).uncheck()
  await backgroundFiltersGroup
    .getByRole('checkbox', { name: 'Perk every 2 veteran levels' })
    .uncheck()
  await backgroundFiltersGroup
    .getByRole('checkbox', { name: 'Perk every 3 veteran levels' })
    .uncheck()
  await backgroundFiltersGroup
    .getByRole('checkbox', { name: 'Perk every 4 veteran levels' })
    .uncheck()
  await expect(filterBackgroundsButton).toHaveAttribute('data-active-filter', 'false')
  await expect(filterBackgroundsButton.getByTestId('background-fit-filter-icon')).toHaveAttribute(
    'fill',
    'none',
  )

  await page.getByLabel('Search perks').click()
  await expect(filterBackgroundsButton).toHaveAttribute('aria-expanded', 'false')
  await expect(
    page.getByRole('region', {
      name: 'Background filters',
    }),
  ).toHaveCount(0)
})

test('keeps the background filter dropdown visible above overlapped content', async ({ page }) => {
  await gotoBuildPlannerUrl(page, denseSharedBuildUrl, { height: 980, width: 390 })

  const backgroundFitPanel = getBackgroundFitPanel(page)

  await ensureBackgroundFitPanelExpanded(backgroundFitPanel)
  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await expect(
    backgroundFitPanel.getByTestId('background-fit-card').filter({ hasText: 'Bastard' }).first(),
  ).toBeVisible()

  await backgroundFitPanel.evaluate((panel) => {
    const filterButton = panel.querySelector('[data-testid="background-fit-filter-button"]')

    if (!(filterButton instanceof HTMLElement)) {
      return
    }

    const filterButtonRectangle = filterButton.getBoundingClientRect()
    const targetButtonBottom = window.innerHeight * 0.65

    window.scrollBy(0, Math.max(0, filterButtonRectangle.bottom - targetButtonBottom))
  })

  const filterBackgroundsButton = backgroundFitPanel.getByRole('button', {
    name: 'Filter backgrounds',
  })

  await expect(filterBackgroundsButton).toBeVisible()
  await expect(
    backgroundFitPanel.getByTestId('background-fit-card').filter({ hasText: 'Bastard' }).first(),
  ).toBeVisible()
  await filterBackgroundsButton.click()

  const backgroundFiltersGroup = page.getByRole('region', {
    name: 'Background filters',
  })

  await expect(backgroundFiltersGroup).toBeVisible()

  const stackingProbe = await backgroundFiltersGroup.evaluate((filterPopover) => {
    const filterPopoverRectangle = filterPopover.getBoundingClientRect()

    function readStackingAtPoint(x: number, y: number) {
      const elementsAtOverlap = document.elementsFromPoint(x, y)
      const topElement = elementsAtOverlap[0] ?? null
      const filterPopoverStackIndex = elementsAtOverlap.findIndex(
        (element) => element === filterPopover || filterPopover.contains(element),
      )
      const backgroundFitCardStackIndex = elementsAtOverlap.findIndex(
        (element) =>
          element instanceof HTMLElement &&
          element.closest('[data-testid="background-fit-card"]') !== null,
      )

      return {
        backgroundFitCardStackIndex,
        filterPopoverOwnsTopElement:
          topElement !== null &&
          (topElement === filterPopover || filterPopover.contains(topElement)),
        filterPopoverStackIndex,
        isStackedAboveOverlappedBackgroundFitCards:
          backgroundFitCardStackIndex < 0 ||
          (filterPopoverStackIndex >= 0 && backgroundFitCardStackIndex > filterPopoverStackIndex),
        isWithinViewport:
          filterPopoverRectangle.top >= -1 &&
          filterPopoverRectangle.left >= -1 &&
          filterPopoverRectangle.bottom <= window.innerHeight + 1 &&
          filterPopoverRectangle.right <= window.innerWidth + 1,
        overlappingBackgroundFitCardFound: backgroundFitCardStackIndex >= 0,
        topElementTestId:
          topElement instanceof HTMLElement ? (topElement.dataset.testid ?? null) : null,
      }
    }

    const sampleXs = [0.25, 0.5, 0.75].map((sampleRatio) =>
      Math.min(
        window.innerWidth - 1,
        Math.max(1, filterPopoverRectangle.left + filterPopoverRectangle.width * sampleRatio),
      ),
    )
    const sampleYs = [0.25, 0.5, 0.75].map((sampleRatio) =>
      Math.min(
        window.innerHeight - 1,
        Math.max(1, filterPopoverRectangle.top + filterPopoverRectangle.height * sampleRatio),
      ),
    )
    let fallbackStackingProbe = readStackingAtPoint(
      Math.min(
        window.innerWidth - 1,
        Math.max(1, filterPopoverRectangle.left + filterPopoverRectangle.width / 2),
      ),
      Math.min(
        window.innerHeight - 1,
        Math.max(1, filterPopoverRectangle.top + filterPopoverRectangle.height / 2),
      ),
    )

    for (const sampleX of sampleXs) {
      for (const sampleY of sampleYs) {
        const stackingProbeAtPoint = readStackingAtPoint(sampleX, sampleY)

        if (
          stackingProbeAtPoint.filterPopoverOwnsTopElement &&
          stackingProbeAtPoint.isStackedAboveOverlappedBackgroundFitCards
        ) {
          return stackingProbeAtPoint
        }

        if (
          !fallbackStackingProbe.filterPopoverOwnsTopElement &&
          stackingProbeAtPoint.filterPopoverOwnsTopElement
        ) {
          fallbackStackingProbe = stackingProbeAtPoint
        }
      }
    }

    return fallbackStackingProbe
  })

  expect(stackingProbe).toMatchObject({
    filterPopoverOwnsTopElement: true,
    isStackedAboveOverlappedBackgroundFitCards: true,
    isWithinViewport: true,
  })
  expect(stackingProbe.filterPopoverStackIndex).toBeGreaterThanOrEqual(0)
  if (stackingProbe.overlappingBackgroundFitCardFound) {
    expect(stackingProbe.backgroundFitCardStackIndex).toBeGreaterThan(
      stackingProbe.filterPopoverStackIndex,
    )
  }
})

test('shows probabilistic background fit matches with plain percentage text', async ({ page }) => {
  await gotoBuildPlannerUrl(page, apprenticeAlertDetailUrl, mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const detailPanel = getDetailPanel(page)

  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await expect(detailPanel.getByRole('heading', { level: 2, name: 'Apprentice' })).toBeVisible()

  const otherNativePerkGroupsToggle = detailPanel.getByTestId('detail-other-perk-groups-toggle')

  await expect(otherNativePerkGroupsToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(detailPanel.getByTestId('detail-other-perk-groups-section')).toHaveCount(0)

  await otherNativePerkGroupsToggle.click()

  const otherNativePerkGroupsSection = detailPanel.getByTestId('detail-other-perk-groups-section')

  await expect(otherNativePerkGroupsToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(otherNativePerkGroupsSection).toBeVisible()
  await expect(otherNativePerkGroupsSection.getByTestId('planner-group-card').first()).toBeVisible()
  await expect(
    otherNativePerkGroupsSection
      .getByTestId('planner-group-card')
      .first()
      .getByTestId('planner-pill')
      .first(),
  ).toBeVisible()
  const otherNativeGroupLayout = await otherNativePerkGroupsSection.evaluate((section) => {
    const list = section.querySelector('ul')
    const firstCard = section.querySelector('[data-testid="planner-group-card"]')

    if (!(list instanceof HTMLElement) || !(firstCard instanceof HTMLElement)) {
      return null
    }

    const listStyle = window.getComputedStyle(list)
    const listRect = list.getBoundingClientRect()
    const firstCardRect = firstCard.getBoundingClientRect()

    return {
      firstCardWidth: firstCardRect.width,
      gridColumnCount: listStyle.gridTemplateColumns.split(' ').filter(Boolean).length,
      listDisplay: listStyle.display,
      listWidth: listRect.width,
    }
  })

  expect(otherNativeGroupLayout).toEqual(
    expect.objectContaining({
      gridColumnCount: 3,
      listDisplay: 'grid',
    }),
  )
  expect(otherNativeGroupLayout?.firstCardWidth ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(
    (otherNativeGroupLayout?.listWidth ?? 0) / 3 + 4,
  )
  await expect(
    otherNativePerkGroupsSection.getByRole('button', { name: 'Select perk group Calm' }),
  ).toHaveCount(0)

  const matchedPerkGroupsRegion = detailPanel.getByRole('region', { name: 'Matched perk groups' })
  const calmMatchButton = matchedPerkGroupsRegion.getByRole('button', {
    name: 'Select perk group Calm',
  })
  const calmMatchRow = calmMatchButton.locator(
    'xpath=ancestor::*[@data-testid="planner-group-card"][1]',
  )

  await expect(detailPanel.getByText('Possible', { exact: true }).first()).toBeVisible()
  await expect(calmMatchButton).toBeVisible()
  await expect(calmMatchRow).toHaveAttribute('data-testid', 'planner-group-card')
  await expect(calmMatchRow.getByTestId('background-fit-category-badge')).toHaveCount(0)
  await expect(calmMatchRow.getByTestId('planner-slot-category')).toHaveCount(0)
  await expect(calmMatchRow.getByTestId('background-fit-match-probability-badge')).toHaveText(
    /\d+(\.\d)?%/,
  )
  const calmMatchProbabilityStyle = await calmMatchRow
    .getByTestId('background-fit-match-probability-badge')
    .evaluate((element) => {
      const computedStyle = window.getComputedStyle(element)

      return {
        backgroundImage: computedStyle.backgroundImage,
        borderRadius: computedStyle.borderTopLeftRadius,
        paddingLeft: computedStyle.paddingLeft,
      }
    })

  expect(calmMatchProbabilityStyle).toEqual({
    backgroundImage: 'none',
    borderRadius: '0px',
    paddingLeft: '0px',
  })
  await expect(calmMatchRow).not.toContainText(/\/\s*\d+\s+perks?\s*\//)
  await calmMatchButton.click()
  await expect(page.getByLabel('Search perks')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Disable category Traits' })).toBeVisible()
  await expect(getSidebarPerkGroupButton(page, 'Calm')).toHaveAttribute('aria-pressed', 'true')
})

test('keeps the background search enabled without any picked perks', async ({ page }) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await expect(backgroundSearchInput).toBeEnabled()
  await expect(backgroundFitPanel.getByText(/Showing all backgrounds/i)).toHaveCount(0)
  await expect(backgroundFitPanel.getByText(/Exact probabilities/i)).toHaveCount(0)

  await backgroundSearchInput.fill('Fisher')

  await expect(
    backgroundFitPanel.getByRole('heading', {
      level: 3,
      name: 'Fisherman',
    }),
  ).toBeVisible()
  await expect(backgroundFitPanel.locator('[data-search-highlight="true"]')).toContainText([
    'Fisher',
  ])
  await expect(backgroundFitPanel.getByText(/Ranked by expected perks pickable./i)).toHaveCount(0)
})

test('hides redundant background disambiguator pills when they only repeat the name', async ({
  page,
}) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await backgroundSearchInput.fill('Assassin')

  await expect
    .poll(async () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="background-fit-card"]')]
          .map((backgroundFitCard) => {
            const heading = backgroundFitCard.querySelector('h3')?.textContent?.trim() ?? ''
            const disambiguator =
              backgroundFitCard
                .querySelector('[data-testid="background-fit-disambiguator"]')
                ?.textContent?.trim() ?? null

            return { disambiguator, heading }
          })
          .filter((backgroundFitCard) => backgroundFitCard.heading === 'Assassin'),
      ),
    )
    .toContainEqual({
      disambiguator: null,
      heading: 'Assassin',
    })
})

test('keeps duplicate background disambiguator spaces visible when highlighted', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, '/?origin-backgrounds=true', mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')
  const gladiatorOriginPill = backgroundFitPanel
    .getByTestId('background-fit-disambiguator')
    .filter({ hasText: 'Variant: Gladiator origin' })

  await backgroundSearchInput.fill('gladiator origin')

  await expect(gladiatorOriginPill).toHaveCount(1)
  await expectHighlightedPillBoundaryGap(
    gladiatorOriginPill,
    'gladiator origin',
    'before-highlight',
  )

  await backgroundSearchInput.fill('gladiator')

  await expect(gladiatorOriginPill).toHaveCount(1)
  await expectHighlightedPillBoundaryGap(gladiatorOriginPill, 'gladiator', 'after-highlight')
})

test('labels duplicate backgrounds by gameplay distinction', async ({ page }) => {
  await gotoBuildPlannerUrl(page, '/?origin-backgrounds=true', mediumBuildPlannerViewport)

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await backgroundSearchInput.fill('framed beggar')

  await expect
    .poll(() => getVisibleDisambiguatorLabelsForBackground(page, 'Framed Beggar'))
    .toEqual([])

  await backgroundSearchInput.fill('gladiator')

  await expect
    .poll(() => getVisibleDisambiguatorLabelsForBackground(page, 'Gladiator'))
    .toEqual(['Variant: Gladiator origin', 'Variant: Legion', 'Variant: Old gladiator'])
})

test('keeps zero-match backgrounds after matching backgrounds in the full ranked list', async ({
  page,
}) => {
  await gotoBuildPlanner(page, mediumBuildPlannerViewport)
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-body')

  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Inspect background Apprentice' }),
  ).toBeVisible()
  await expectBackgroundFitCalculationComplete(backgroundFitPanel)

  const backgroundNameOrder = await collectVirtualizedTextContentInScrollContainer({
    page,
    scrollContainer: backgroundFitPanelBody,
    selector: '[data-testid="background-fit-card"] h3',
  })

  expect(backgroundNameOrder).toContain('Apprentice')
  expect(backgroundNameOrder).toContain('Fisherman')
  expect(backgroundNameOrder.indexOf('Apprentice')).toBeLessThan(
    backgroundNameOrder.indexOf('Fisherman'),
  )
})

test('keeps dense background names readable from a shared build url and starts collapsed', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, denseSharedBuildUrl, { width: 1400, height: 900 })

  const backgroundFitPanel = getBackgroundFitPanel(page)

  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Expand background fit' }),
  ).toHaveAttribute('aria-expanded', 'false')
  await backgroundFitPanel.getByRole('button', { name: 'Expand background fit' }).click()
  await expect(
    backgroundFitPanel.getByRole('button', { name: 'Collapse background fit' }),
  ).toHaveAttribute('aria-expanded', 'true')
  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await expect(backgroundFitPanel.getByText(/Ranked by must-have build chance./i)).toBeVisible()

  const denseBuildBackgroundCard = backgroundFitPanel
    .getByTestId('background-fit-card')
    .filter({ hasText: denseSharedBuildSearchBackgroundName })
    .first()
  const denseBuildBackgroundHeading = denseBuildBackgroundCard.locator('h3')

  await denseBuildBackgroundHeading.scrollIntoViewIfNeeded()
  await expect(denseBuildBackgroundHeading).toBeVisible()
  await expect(
    denseBuildBackgroundCard.getByRole('button', {
      name: new RegExp(`Inspect background ${denseSharedBuildSearchBackgroundName}`),
    }),
  ).toHaveAttribute('aria-pressed', 'false')
  await expect
    .poll(async () => {
      const denseBuildBackgroundBoundingBox = await denseBuildBackgroundHeading.boundingBox()

      return denseBuildBackgroundBoundingBox === null
        ? null
        : {
            height: denseBuildBackgroundBoundingBox.height,
            width: denseBuildBackgroundBoundingBox.width,
          }
    })
    .toMatchObject({
      height: expect.any(Number),
      width: expect.any(Number),
    })
  const denseBuildBackgroundBoundingBox = await denseBuildBackgroundHeading.boundingBox()

  expect(denseBuildBackgroundBoundingBox).not.toBeNull()
  expect(denseBuildBackgroundBoundingBox!.width).toBeGreaterThan(90)
  expect(denseBuildBackgroundBoundingBox!.width).toBeGreaterThan(
    denseBuildBackgroundBoundingBox!.height * 2,
  )
})

test('keeps the dense build workspace visible while filtering backgrounds on desktop', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(page, denseSharedBuildUrl, { width: 1365, height: 900 })

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-content')
  const backgroundFitResultsScroll = backgroundFitPanel.getByTestId('background-fit-panel-body')
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await ensureBackgroundFitPanelExpanded(backgroundFitPanel)
  await backgroundSearchInput.fill(denseSharedBuildSearchBackgroundQuery)

  const denseBuildBackgroundHeading = backgroundFitPanel.getByRole('heading', {
    level: 3,
    name: denseSharedBuildSearchBackgroundName,
  })

  await expect(denseBuildBackgroundHeading).toBeVisible()
  await expect
    .poll(async () =>
      page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
    )
    .toBeLessThanOrEqual(1)
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const workspace = document.querySelector('[data-testid="workspace"]') as HTMLElement | null

        return workspace?.getBoundingClientRect().height ?? 0
      }),
    )
    .toBeGreaterThanOrEqual(280)
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const plannerBoard = document.querySelector(
          '[data-testid="planner-board"]',
        ) as HTMLElement | null

        return plannerBoard === null ? 0 : plannerBoard.scrollHeight - plannerBoard.clientHeight
      }),
    )
    .toBeGreaterThan(200)
  await expect
    .poll(async () => backgroundFitPanelBody.evaluate((element) => element.clientHeight))
    .toBeGreaterThanOrEqual(280)
  await expect
    .poll(async () =>
      backgroundFitResultsScroll.evaluate((element) => element.scrollHeight - element.clientHeight),
    )
    .toBeLessThanOrEqual(1)
  await expect
    .poll(async () =>
      page.evaluate((expectedBackgroundName) => {
        const backgroundFitPanelBody = document.querySelector(
          '[data-testid="background-fit-panel-body"]',
        )
        const denseBuildBackgroundHeading = [
          ...document.querySelectorAll('[data-testid="background-fit-card"] h3'),
        ].find((heading) => heading.textContent?.trim() === expectedBackgroundName)

        if (
          !(backgroundFitPanelBody instanceof HTMLElement) ||
          !(denseBuildBackgroundHeading instanceof HTMLElement)
        ) {
          return false
        }

        const backgroundFitPanelBodyBox = backgroundFitPanelBody.getBoundingClientRect()
        const denseBuildBackgroundHeadingBox = denseBuildBackgroundHeading.getBoundingClientRect()

        return (
          denseBuildBackgroundHeadingBox.top >= backgroundFitPanelBodyBox.top &&
          denseBuildBackgroundHeadingBox.bottom <= backgroundFitPanelBodyBox.bottom
        )
      }, denseSharedBuildSearchBackgroundName),
    )
    .toBe(true)
})

test('does not stretch the background search field on tall desktop screens', async ({ page }) => {
  await gotoBuildPlannerUrl(page, denseSharedBuildUrl, { width: 1365, height: 1300 })

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-body')
  const backgroundSearchInput = backgroundFitPanel.getByLabel('Search backgrounds')

  await ensureBackgroundFitPanelExpanded(backgroundFitPanel)
  await backgroundSearchInput.fill(denseSharedBuildSearchBackgroundQuery)
  await expect(
    backgroundFitPanel.getByRole('heading', {
      level: 3,
      name: denseSharedBuildSearchBackgroundName,
    }),
  ).toBeVisible()
  await expect
    .poll(async () =>
      backgroundFitPanelBody.evaluate((element) => element.scrollHeight - element.clientHeight),
    )
    .toBeLessThanOrEqual(1)
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const searchField = document.querySelector(
          '[data-testid="background-fit-search-field"]',
        ) as HTMLElement | null

        return searchField?.getBoundingClientRect().height ?? Number.POSITIVE_INFINITY
      }),
    )
    .toBeLessThanOrEqual(60)
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const rankingSummary = document.querySelector(
          '[data-testid="background-fit-ranking-summary"]',
        ) as HTMLElement | null

        if (rankingSummary === null) {
          return 'missing'
        }

        return window.getComputedStyle(rankingSummary).display
      }),
    )
    .toBe('block')
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const backgroundFitStatus = document.querySelector(
          '[data-testid="background-fit-status"]',
        ) as HTMLElement | null
        const firstCard = document.querySelector(
          '[data-testid="background-fit-card"]',
        ) as HTMLElement | null

        if (backgroundFitStatus === null || firstCard === null) {
          return Number.POSITIVE_INFINITY
        }

        return (
          firstCard.getBoundingClientRect().top - backgroundFitStatus.getBoundingClientRect().bottom
        )
      }),
    )
    .toBeLessThanOrEqual(24)
})

for (const viewport of [
  { width: 2560, height: 1313 },
  { width: 1366, height: 768 },
]) {
  test(
    'browses backgrounds with no picks or search at ' + viewport.width + 'px',
    async ({ page }) => {
      await gotoBuildPlanner(page, viewport)
      const panel = getBackgroundFitPanel(page)
      if (viewport.width === 1366)
        await panel.getByRole('button', { name: 'Expand background fit' }).click()
      await expect(panel.getByLabel('Search backgrounds')).toHaveValue('')
      const cards = panel.getByTestId('background-fit-card')
      await expect(cards.nth(1)).toBeInViewport()
      const first = cards.first()
      const name = await first.getByRole('heading', { level: 3 }).innerText()
      await first.getByRole('button').click()
      await expect(
        getDetailPanel(page).getByRole('heading', { level: 2, name, exact: true }),
      ).toBeVisible()
      await panel.getByLabel('Search backgrounds').fill('Apprentice')
      await expect(
        cards.first().getByRole('heading', { name: 'Apprentice', exact: true }),
      ).toBeVisible()
      await panel.getByLabel('Search backgrounds').fill('')
      await expect(cards.nth(1)).toBeInViewport()
    },
  )
}
