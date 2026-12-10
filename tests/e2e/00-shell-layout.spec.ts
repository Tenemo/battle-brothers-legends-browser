import { expect, test, type Page } from '@playwright/test'
import {
  addPerkToBuildFromResults,
  ensureBackgroundFitPanelExpanded,
  expectBackgroundFitCalculationComplete,
  expectNoDocumentHorizontalOverflow,
  expectNoWorkspaceHorizontalClip,
  expectPlannerGroupTilesSettled,
  expectViewportLocked,
  getBackgroundFitPanel,
  getPlannerBoardVisualVerticalOverflow,
  getBuildIndividualGroupsList,
  getBuildPerksBar,
  getBuildSharedGroupsList,
  gotoBuildPlanner,
  gotoBuildPlannerUrl,
  searchPerks,
} from './support/build-planner-page'

const denseDesktopBuildUrl =
  '/?build=Axe+Mastery,Mace+Mastery,Sword+Mastery,Recover,Berserk,Nimble,Dodge,Underdog,Battle+Flow,Killing+Frenzy,Rotation,Colossus'

type DenseDesktopViewportExpectation = {
  isBackgroundFitExpandedByDefault: boolean
  maximumDetailPanelBodyGap: number
  maximumDetailPanelBodyPaddingTop: number
  maximumDetailParagraphMarginTop: number
  maximumPerkPlacementIconWidth: number
  maximumPerkRowIconWidth: number
  maximumPerkRowPaddingBlock: number
  maximumPlannerHeight: number
  maximumResultsListGap: number
  minimumPlannerBoardOverflow: number
  minimumResultsListHeight: number
  minimumWorkspaceHeight: number
  viewportSize: { height: number; width: number }
}

const maximumAlignedSidePanelWidthDifference = 2
const maximumCollapsedBackgroundFitPanelWidth = 40

const compactDesktopDensityExpectation = {
  maximumDetailPanelBodyGap: 8,
  maximumDetailPanelBodyPaddingTop: 8,
  maximumDetailParagraphMarginTop: 4.5,
  maximumPerkPlacementIconWidth: 22,
  maximumPerkRowIconWidth: 38,
  maximumPerkRowPaddingBlock: 36,
  maximumResultsListGap: 6,
}

const denseDesktopViewportExpectations: DenseDesktopViewportExpectation[] = [
  {
    ...compactDesktopDensityExpectation,
    isBackgroundFitExpandedByDefault: true,
    maximumPlannerHeight: 280,
    minimumPlannerBoardOverflow: 0,
    minimumResultsListHeight: 600,
    minimumWorkspaceHeight: 720,
    viewportSize: { height: 1080, width: 1920 },
  },
  {
    ...compactDesktopDensityExpectation,
    isBackgroundFitExpandedByDefault: true,
    maximumPlannerHeight: 300,
    minimumPlannerBoardOverflow: 40,
    minimumResultsListHeight: 380,
    minimumWorkspaceHeight: 520,
    viewportSize: { height: 900, width: 1440 },
  },
  {
    ...compactDesktopDensityExpectation,
    isBackgroundFitExpandedByDefault: false,
    maximumPlannerHeight: 250,
    minimumPlannerBoardOverflow: 80,
    minimumResultsListHeight: 320,
    minimumWorkspaceHeight: 430,
    viewportSize: { height: 768, width: 1366 },
  },
  {
    ...compactDesktopDensityExpectation,
    isBackgroundFitExpandedByDefault: false,
    maximumPlannerHeight: 235,
    minimumPlannerBoardOverflow: 100,
    minimumResultsListHeight: 300,
    minimumWorkspaceHeight: 400,
    viewportSize: { height: 720, width: 1280 },
  },
]

const desktopScrollbarTargets = [
  '[data-testid="background-fit-panel-body"]',
  '[data-testid="category-sidebar-body"]',
  '[data-testid="results-list"]',
  '[data-testid="detail-panel-body"]',
  '[data-testid="planner-board"]',
]

async function readDenseDesktopLayoutMetrics(page: Page) {
  return page.evaluate(() => {
    function parsePixelValue(value: string) {
      const parsedValue = Number.parseFloat(value)

      return Number.isFinite(parsedValue) ? parsedValue : Number.POSITIVE_INFINITY
    }

    const planner = document.querySelector('[aria-label="Build planner"]') as HTMLElement | null
    const plannerBoard = document.querySelector(
      '[data-testid="planner-board"]',
    ) as HTMLElement | null
    const backgroundFitPanel = document.querySelector(
      '[data-testid="background-fit-panel"]',
    ) as HTMLElement | null
    const categorySidebar = document.querySelector(
      '[data-testid="category-sidebar"]',
    ) as HTMLElement | null
    const detailPanel = document.querySelector('[data-testid="detail-panel"]') as HTMLElement | null
    const detailPanelBody = document.querySelector(
      '[data-testid="detail-panel-body"]',
    ) as HTMLElement | null
    const detailParagraph = document.querySelector(
      '[data-testid="detail-section"] p',
    ) as HTMLElement | null
    const firstPerkPlacementIcon = document.querySelector(
      '[data-testid="perk-placement-icon"]',
    ) as HTMLElement | null
    const firstPerkRow = document.querySelector('[data-testid="perk-row"]') as HTMLElement | null
    const firstPerkRowIcon = document.querySelector(
      '[data-testid="perk-row-icon"]',
    ) as HTMLElement | null
    const resultsList = document.querySelector('[data-testid="results-list"]') as HTMLElement | null
    const resultsPanel = document.querySelector(
      '[data-testid="results-panel"]',
    ) as HTMLElement | null
    const workspace = document.querySelector('[data-testid="workspace"]') as HTMLElement | null
    const detailPanelBodyStyle =
      detailPanelBody === null ? null : window.getComputedStyle(detailPanelBody)
    const detailParagraphStyle =
      detailParagraph === null ? null : window.getComputedStyle(detailParagraph)
    const firstPerkRowStyle = firstPerkRow === null ? null : window.getComputedStyle(firstPerkRow)
    const resultsListStyle = resultsList === null ? null : window.getComputedStyle(resultsList)

    return {
      backgroundFitPanelLeft:
        backgroundFitPanel?.getBoundingClientRect().left ?? Number.POSITIVE_INFINITY,
      backgroundFitPanelWidth: backgroundFitPanel?.getBoundingClientRect().width ?? 0,
      categorySidebarLeft:
        categorySidebar?.getBoundingClientRect().left ?? Number.POSITIVE_INFINITY,
      categorySidebarWidth: categorySidebar?.getBoundingClientRect().width ?? 0,
      detailPanelLeft: detailPanel?.getBoundingClientRect().left ?? Number.POSITIVE_INFINITY,
      detailPanelWidth: detailPanel?.getBoundingClientRect().width ?? 0,
      detailPanelBodyGap:
        detailPanelBodyStyle === null
          ? Number.POSITIVE_INFINITY
          : parsePixelValue(detailPanelBodyStyle.rowGap),
      detailPanelBodyPaddingTop:
        detailPanelBodyStyle === null
          ? Number.POSITIVE_INFINITY
          : parsePixelValue(detailPanelBodyStyle.paddingTop),
      detailParagraphMarginTop:
        detailParagraphStyle === null
          ? Number.POSITIVE_INFINITY
          : parsePixelValue(detailParagraphStyle.marginTop),
      perkPlacementIconWidth: firstPerkPlacementIcon?.getBoundingClientRect().width ?? 0,
      perkRowIconWidth: firstPerkRowIcon?.getBoundingClientRect().width ?? 0,
      perkRowPaddingBlock:
        firstPerkRowStyle === null
          ? Number.POSITIVE_INFINITY
          : parsePixelValue(firstPerkRowStyle.paddingTop) +
            parsePixelValue(firstPerkRowStyle.paddingBottom),
      plannerBoardOverflow:
        plannerBoard === null
          ? Number.POSITIVE_INFINITY
          : plannerBoard.scrollHeight - plannerBoard.clientHeight,
      plannerHeight: planner?.getBoundingClientRect().height ?? Number.POSITIVE_INFINITY,
      resultsPanelLeft: resultsPanel?.getBoundingClientRect().left ?? Number.POSITIVE_INFINITY,
      resultsPanelWidth: resultsPanel?.getBoundingClientRect().width ?? 0,
      resultsListHeight: resultsList?.clientHeight ?? 0,
      resultsListGap:
        resultsListStyle === null
          ? Number.POSITIVE_INFINITY
          : parsePixelValue(resultsListStyle.rowGap),
      workspaceHeight: workspace?.clientHeight ?? 0,
    }
  })
}

async function expectScrollStepsDoNotMoveBackward({
  page,
  scrollDelta,
  selector,
  stepCount,
}: {
  page: Page
  scrollDelta: number
  selector: string
  stepCount: number
}) {
  let positiveScrollStepCount = 0

  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    const scrollTopBeforeStep = await page.evaluate((targetSelector) => {
      const scrollContainer = document.querySelector(targetSelector) as HTMLElement | null

      if (scrollContainer === null) {
        throw new Error(`Missing scroll container: ${targetSelector}`)
      }

      return scrollContainer.scrollTop
    }, selector)

    await page.evaluate(
      ({ scrollDelta, targetSelector }) => {
        const scrollContainer = document.querySelector(targetSelector) as HTMLElement | null

        if (scrollContainer === null) {
          throw new Error(`Missing scroll container: ${targetSelector}`)
        }

        scrollContainer.scrollTop += scrollDelta
      },
      { scrollDelta, targetSelector: selector },
    )

    await expect
      .poll(async () =>
        page.evaluate((targetSelector) => {
          const scrollContainer = document.querySelector(targetSelector) as HTMLElement | null

          if (scrollContainer === null) {
            throw new Error(`Missing scroll container: ${targetSelector}`)
          }

          return scrollContainer.scrollTop
        }, selector),
      )
      .toBeGreaterThanOrEqual(scrollTopBeforeStep)

    const scrollTopAfterStep = await page.evaluate((targetSelector) => {
      const scrollContainer = document.querySelector(targetSelector) as HTMLElement | null

      if (scrollContainer === null) {
        throw new Error(`Missing scroll container: ${targetSelector}`)
      }

      return scrollContainer.scrollTop
    }, selector)

    if (scrollTopAfterStep > scrollTopBeforeStep) {
      positiveScrollStepCount += 1
    }
  }

  expect(positiveScrollStepCount).toBeGreaterThan(0)
}

async function readRailControlMetrics(page: Page) {
  return page.evaluate(() => {
    function readInheritedLengthInPixels(element: HTMLElement, customPropertyName: string) {
      const probe = document.createElement('div')
      probe.style.position = 'fixed'
      probe.style.visibility = 'hidden'
      probe.style.pointerEvents = 'none'
      probe.style.width = `var(${customPropertyName})`
      probe.style.height = '0'
      element.append(probe)

      const lengthInPixels = probe.getBoundingClientRect().width
      probe.remove()

      return lengthInPixels
    }

    function readButtonMetric(accessibleNameText: string) {
      const button = Array.from(document.querySelectorAll('button')).find((candidateButton) =>
        candidateButton.getAttribute('aria-label')?.includes(accessibleNameText),
      )

      if (!(button instanceof HTMLButtonElement)) {
        throw new Error(`Missing rail button containing "${accessibleNameText}".`)
      }

      const chevron = button.querySelector('svg')

      if (!(chevron instanceof SVGElement)) {
        throw new Error(`Missing rail chevron for "${accessibleNameText}".`)
      }

      const buttonBounds = button.getBoundingClientRect()
      const chevronBounds = chevron.getBoundingClientRect()

      return {
        buttonHeight: buttonBounds.height,
        buttonWidth: buttonBounds.width,
        chevronStrokeWidth: Number(chevron.getAttribute('stroke-width')),
        chevronWidth: chevronBounds.width,
        originalDesktopRailThickness: readInheritedLengthInPixels(button, '--control-height-lg'),
        originalMobileRailHeight: readInheritedLengthInPixels(button, '--primitive-length-3-25rem'),
      }
    }

    return {
      backgroundFit: readButtonMetric('background fit'),
      categoryFilters: readButtonMetric('category filters'),
    }
  })
}

async function readDesktopRailEdgeMetrics(page: Page) {
  return page.evaluate(() => {
    function getRequiredElement(selector: string) {
      const element = document.querySelector(selector)

      if (!(element instanceof HTMLElement)) {
        throw new Error(`Missing desktop rail element for selector ${selector}.`)
      }

      return element
    }

    function getRequiredButton(selector: string) {
      const element = document.querySelector(selector)

      if (!(element instanceof HTMLButtonElement)) {
        throw new Error(`Missing desktop rail button for selector ${selector}.`)
      }

      return element
    }

    function getTranslateX(element: HTMLElement) {
      const transform = window.getComputedStyle(element).transform

      if (transform === 'none') {
        return 0
      }

      return new DOMMatrixReadOnly(transform).m41
    }

    const backgroundFitPanel = getRequiredElement('[data-testid="background-fit-panel"]')
    const backgroundFitBody = getRequiredElement('[data-testid="background-fit-panel-content"]')
    const backgroundFitButton = getRequiredButton('button[aria-label*="background fit"]')
    const categorySidebar = getRequiredElement('[data-testid="category-sidebar"]')
    const categorySidebarBody = getRequiredElement('[data-testid="category-sidebar-body"]')
    const categorySidebarButton = getRequiredButton('button[aria-label*="category filters"]')

    const backgroundFitPanelBounds = backgroundFitPanel.getBoundingClientRect()
    const backgroundFitBodyBounds = backgroundFitBody.getBoundingClientRect()
    const backgroundFitButtonBounds = backgroundFitButton.getBoundingClientRect()
    const categorySidebarBounds = categorySidebar.getBoundingClientRect()
    const categorySidebarBodyBounds = categorySidebarBody.getBoundingClientRect()
    const categorySidebarButtonBounds = categorySidebarButton.getBoundingClientRect()

    return {
      backgroundFit: {
        bodyRight: backgroundFitBodyBounds.right,
        buttonLeft: backgroundFitButtonBounds.left,
        buttonRight: backgroundFitButtonBounds.right,
        panelRight: backgroundFitPanelBounds.right,
        transformX: getTranslateX(backgroundFitBody),
      },
      categorySidebar: {
        bodyLeft: categorySidebarBodyBounds.left,
        buttonLeft: categorySidebarButtonBounds.left,
        buttonRight: categorySidebarButtonBounds.right,
        panelLeft: categorySidebarBounds.left,
        transformX: getTranslateX(categorySidebarBody),
      },
    }
  })
}

async function readBelowDesktopSectionTops(page: Page) {
  return page.evaluate(() => {
    function getElementTop(selector: string) {
      const element = document.querySelector(selector)

      if (!(element instanceof HTMLElement)) {
        throw new Error(`Missing section for selector ${selector}.`)
      }

      return element.getBoundingClientRect().top
    }

    return {
      backgroundFit: getElementTop('[data-testid="background-fit-panel"]'),
      buildPlanner: getElementTop('[aria-label="Build planner"]'),
      filters: getElementTop('[data-testid="category-sidebar"]'),
      details: getElementTop('[data-testid="detail-panel"]'),
      results: getElementTop('[data-testid="results-panel"]'),
    }
  })
}

async function readMobileTouchTargetMetrics(page: Page) {
  return page.evaluate(() => {
    const targetSelectors = [
      {
        name: 'repository link',
        selector: 'a[aria-label="Open the build planner repository on GitHub"]',
      },
      { name: 'perk filter', selector: '[data-testid="perk-filter-button"]' },
      {
        name: 'result build toggle',
        selector: 'button[aria-label="Add Blacksmiths Technique to build from results"]',
      },
      {
        name: 'planner section toggle',
        selector: '[data-testid="planner-section-toggle"]',
      },
      { name: 'category filter', selector: 'button[aria-label^="Enable category Weapon "]' },
      { name: 'category filters rail', selector: 'button[aria-label="Collapse category filters"]' },
      { name: 'background fit rail', selector: 'button[aria-label="Collapse background fit"]' },
    ]

    return targetSelectors.map(({ name, selector }) => {
      const element = document.querySelector(selector)

      if (!(element instanceof HTMLElement)) {
        throw new Error(`Missing touch target "${name}" for selector ${selector}.`)
      }

      const rectangle = element.getBoundingClientRect()

      return {
        height: rectangle.height,
        name,
        width: rectangle.width,
      }
    })
  })
}

test('keeps the shell pinned to the viewport with always-visible planner rows', async ({
  page,
}) => {
  await gotoBuildPlanner(page, { height: 768, width: 1366 })
  await page.getByRole('button', { name: 'Show all categories' }).click()
  await expectViewportLocked(page)
  const buildPlanner = page.getByLabel('Build planner')

  await expect(page.getByText('No perks picked yet.')).toBeVisible()
  await expect(getBuildPerksBar(page).getByText('Pick a perk to start')).toBeVisible()
  await expect(
    getBuildSharedGroupsList(page).getByText(
      'Perk groups covering 2 or more picked perks will appear here',
    ),
  ).toBeVisible()
  await expect(
    getBuildIndividualGroupsList(page).getByText('Individual perk groups will appear here'),
  ).toBeVisible()
  await expect(buildPlanner.getByText('Perks', { exact: true })).toBeVisible()
  await expect(buildPlanner.getByText('Perk groups for 2+ perks', { exact: true })).toBeVisible()
  await expect(
    buildPlanner.getByText('Perk groups for individual perks', { exact: true }),
  ).toBeVisible()
  await expect.poll(async () => getPlannerBoardVisualVerticalOverflow(page)).toBeLessThanOrEqual(1)
})

test('uses normal page scrolling on tablet widths instead of cramped viewport rows', async ({
  page,
}) => {
  await gotoBuildPlanner(page, { height: 720, width: 900 })
  await expectNoDocumentHorizontalOverflow(page)

  await expect
    .poll(async () =>
      page.evaluate(() => ({
        documentOverflow: window.getComputedStyle(document.documentElement).overflowY,
        documentScrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
      })),
    )
    .toMatchObject({
      documentOverflow: 'auto',
    })

  const scrollableDocumentHeight = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  )
  expect(scrollableDocumentHeight).toBeGreaterThan(200)
})

test('keeps the below-desktop section order consistent across the mobile boundary', async ({
  page,
}) => {
  for (const viewportSize of [
    { height: 740, width: 760 },
    { height: 740, width: 761 },
    { height: 720, width: 900 },
    { height: 720, width: 1279 },
  ]) {
    await gotoBuildPlanner(page, viewportSize)
    await expectNoDocumentHorizontalOverflow(page)

    const sectionTops = await readBelowDesktopSectionTops(page)

    expect(sectionTops.buildPlanner).toBeLessThan(sectionTops.results)
    expect(sectionTops.results).toBeLessThan(sectionTops.details)
    expect(sectionTops.details).toBeLessThan(sectionTops.filters)
    expect(sectionTops.filters).toBeLessThan(sectionTops.backgroundFit)
  }
})

for (const expectation of denseDesktopViewportExpectations) {
  const { height, width } = expectation.viewportSize

  test(`keeps dense picked builds compact at ${width}x${height}`, async ({ page }) => {
    await gotoBuildPlannerUrl(page, denseDesktopBuildUrl, expectation.viewportSize)

    await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
    await expect(page.getByLabel('Search perks')).toBeVisible()
    await getBuildPerksBar(page)
      .getByRole('button', { name: 'Axe Mastery, view from build planner' })
      .click()
    await expect(page.getByRole('heading', { level: 2, name: 'Axe Mastery' })).toBeVisible()
    await expectViewportLocked(page)
    await expectNoDocumentHorizontalOverflow(page)
    await expectNoWorkspaceHorizontalClip(page)

    await expect(
      getBackgroundFitPanel(page).getByRole('button', {
        name: `${expectation.isBackgroundFitExpandedByDefault ? 'Collapse' : 'Expand'} background fit`,
      }),
    ).toHaveAttribute('aria-expanded', String(expectation.isBackgroundFitExpandedByDefault))

    const desktopMetrics = await readDenseDesktopLayoutMetrics(page)

    expect(desktopMetrics.backgroundFitPanelLeft).toBeLessThan(desktopMetrics.detailPanelLeft)
    expect(desktopMetrics.detailPanelLeft).toBeLessThan(desktopMetrics.resultsPanelLeft)
    expect(desktopMetrics.resultsPanelLeft).toBeLessThan(desktopMetrics.categorySidebarLeft)
    expect(desktopMetrics.resultsPanelWidth).toBeLessThanOrEqual(
      desktopMetrics.detailPanelWidth * 0.72,
    )
    expect(
      Math.abs(desktopMetrics.categorySidebarWidth - desktopMetrics.resultsPanelWidth),
    ).toBeLessThanOrEqual(maximumAlignedSidePanelWidthDifference)
    if (expectation.isBackgroundFitExpandedByDefault) {
      expect(
        Math.abs(desktopMetrics.backgroundFitPanelWidth - desktopMetrics.resultsPanelWidth),
      ).toBeLessThanOrEqual(maximumAlignedSidePanelWidthDifference)
    } else {
      expect(desktopMetrics.backgroundFitPanelWidth).toBeLessThanOrEqual(
        maximumCollapsedBackgroundFitPanelWidth,
      )
    }
    expect(desktopMetrics.categorySidebarWidth).toBeLessThanOrEqual(
      desktopMetrics.detailPanelWidth * 0.72,
    )
    expect(desktopMetrics.resultsListGap).toBeLessThanOrEqual(expectation.maximumResultsListGap)
    expect(desktopMetrics.perkRowPaddingBlock).toBeLessThanOrEqual(
      expectation.maximumPerkRowPaddingBlock,
    )
    expect(desktopMetrics.perkRowIconWidth).toBeLessThanOrEqual(expectation.maximumPerkRowIconWidth)
    expect(desktopMetrics.perkPlacementIconWidth).toBeLessThanOrEqual(
      expectation.maximumPerkPlacementIconWidth,
    )
    expect(desktopMetrics.detailPanelBodyGap).toBeLessThanOrEqual(
      expectation.maximumDetailPanelBodyGap,
    )
    expect(desktopMetrics.detailPanelBodyPaddingTop).toBeLessThanOrEqual(
      expectation.maximumDetailPanelBodyPaddingTop,
    )
    expect(desktopMetrics.detailParagraphMarginTop).toBeLessThanOrEqual(
      expectation.maximumDetailParagraphMarginTop,
    )
    expect(desktopMetrics.plannerHeight).toBeLessThanOrEqual(expectation.maximumPlannerHeight)
    expect(desktopMetrics.plannerBoardOverflow).toBeGreaterThanOrEqual(
      expectation.minimumPlannerBoardOverflow,
    )
    expect(desktopMetrics.resultsListHeight).toBeGreaterThanOrEqual(
      expectation.minimumResultsListHeight,
    )
    expect(desktopMetrics.workspaceHeight).toBeGreaterThanOrEqual(
      expectation.minimumWorkspaceHeight,
    )
  })
}

test('keeps desktop side rails thin and mobile rails touchable', async ({ page }) => {
  await gotoBuildPlanner(page, { height: 768, width: 1366 })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()

  const desktopRailMetrics = await readRailControlMetrics(page)

  expect(desktopRailMetrics.backgroundFit.buttonWidth).toBeLessThanOrEqual(
    desktopRailMetrics.backgroundFit.originalDesktopRailThickness * 0.72,
  )
  expect(desktopRailMetrics.categoryFilters.buttonWidth).toBeLessThanOrEqual(
    desktopRailMetrics.categoryFilters.originalDesktopRailThickness * 0.72,
  )
  expect(desktopRailMetrics.backgroundFit.chevronWidth).toBeGreaterThanOrEqual(16)
  expect(desktopRailMetrics.categoryFilters.chevronWidth).toBeGreaterThanOrEqual(16)
  expect(desktopRailMetrics.backgroundFit.chevronStrokeWidth).toBeGreaterThanOrEqual(2.5)
  expect(desktopRailMetrics.categoryFilters.chevronStrokeWidth).toBeGreaterThanOrEqual(2.5)

  await gotoBuildPlanner(page, { height: 844, width: 390 })

  const mobileRailMetrics = await readRailControlMetrics(page)

  expect(mobileRailMetrics.backgroundFit.buttonHeight).toBeGreaterThanOrEqual(40)
  expect(mobileRailMetrics.categoryFilters.buttonHeight).toBeGreaterThanOrEqual(40)
  expect(mobileRailMetrics.backgroundFit.buttonHeight).toBeLessThanOrEqual(48)
  expect(mobileRailMetrics.categoryFilters.buttonHeight).toBeLessThanOrEqual(48)
  expect(mobileRailMetrics.backgroundFit.chevronWidth).toBeGreaterThanOrEqual(16)
  expect(mobileRailMetrics.categoryFilters.chevronWidth).toBeGreaterThanOrEqual(16)
  expect(mobileRailMetrics.backgroundFit.chevronStrokeWidth).toBeGreaterThanOrEqual(2.5)
  expect(mobileRailMetrics.categoryFilters.chevronStrokeWidth).toBeGreaterThanOrEqual(2.5)
})

test('keeps desktop side rail buttons on the workspace-facing edges', async ({ page }) => {
  await gotoBuildPlanner(page, { height: 900, width: 1440 })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Collapse background fit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Collapse category filters' })).toBeVisible()

  const edgeTolerance = 1
  const expandedMetrics = await readDesktopRailEdgeMetrics(page)

  expect(
    Math.abs(expandedMetrics.backgroundFit.buttonRight - expandedMetrics.backgroundFit.panelRight),
  ).toBeLessThanOrEqual(edgeTolerance)
  expect(expandedMetrics.backgroundFit.bodyRight).toBeLessThanOrEqual(
    expandedMetrics.backgroundFit.buttonLeft + edgeTolerance,
  )
  expect(
    Math.abs(
      expandedMetrics.categorySidebar.buttonLeft - expandedMetrics.categorySidebar.panelLeft,
    ),
  ).toBeLessThanOrEqual(edgeTolerance)
  expect(expandedMetrics.categorySidebar.buttonRight).toBeLessThanOrEqual(
    expandedMetrics.categorySidebar.bodyLeft + edgeTolerance,
  )

  await page.getByRole('button', { name: 'Collapse background fit' }).click()
  await page.getByRole('button', { name: 'Collapse category filters' }).click()
  await expect(page.getByRole('button', { name: 'Expand background fit' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(page.getByRole('button', { name: 'Expand category filters' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )

  await expect
    .poll(async () => {
      const metrics = await readDesktopRailEdgeMetrics(page)

      return {
        backgroundFitMovedTowardWorkspace: metrics.backgroundFit.transformX < 0,
        categorySidebarMovedTowardWorkspace: metrics.categorySidebar.transformX > 0,
      }
    })
    .toEqual({
      backgroundFitMovedTowardWorkspace: true,
      categorySidebarMovedTowardWorkspace: true,
    })

  const collapsedMetrics = await readDesktopRailEdgeMetrics(page)

  expect(collapsedMetrics.backgroundFit.transformX).toBeLessThan(0)
  expect(collapsedMetrics.categorySidebar.transformX).toBeGreaterThan(0)
})

test('uses one app scrollbar style across desktop viewport sizes', async ({ page }) => {
  const scrollbarMeasurements = []

  for (const viewportSize of [
    { height: 1080, width: 1920 },
    { height: 1440, width: 2560 },
  ]) {
    await gotoBuildPlanner(page, viewportSize)
    for (const selector of desktopScrollbarTargets) {
      await expect(page.locator(selector)).toBeVisible()
    }

    scrollbarMeasurements.push(
      await page.evaluate((selectors) => {
        const supportsWebKitScrollbars = CSS.supports('selector(::-webkit-scrollbar)')

        return selectors.map((selector) => {
          const element = document.querySelector(selector)

          if (!(element instanceof HTMLElement)) {
            return null
          }

          const computedStyle = window.getComputedStyle(element)
          const scrollbarStyle = window.getComputedStyle(element, '::-webkit-scrollbar')
          const thumbStyle = window.getComputedStyle(element, '::-webkit-scrollbar-thumb')

          return {
            hasScrollContainerAttribute: element.dataset.scrollContainer === 'true',
            standardScrollbarColor:
              typeof computedStyle.scrollbarColor === 'string'
                ? computedStyle.scrollbarColor
                : null,
            scrollbarGutter: computedStyle.scrollbarGutter,
            scrollbarWidth: supportsWebKitScrollbars
              ? scrollbarStyle.width
              : computedStyle.scrollbarWidth,
            selector,
            supportsWebKitScrollbars,
            thumbBackground: supportsWebKitScrollbars
              ? thumbStyle.backgroundColor
              : computedStyle.scrollbarColor,
          }
        })
      }, desktopScrollbarTargets),
    )
  }

  const [standardDesktopMeasurements, largeDesktopMeasurements] = scrollbarMeasurements

  expect(standardDesktopMeasurements).toEqual(largeDesktopMeasurements)
  for (const scrollbarMeasurement of standardDesktopMeasurements) {
    expect(scrollbarMeasurement).not.toBeNull()
    expect(scrollbarMeasurement!.hasScrollContainerAttribute).toBe(true)
    expect(scrollbarMeasurement!.scrollbarGutter).toBe('auto')
    expect(scrollbarMeasurement!.scrollbarWidth).not.toBe('auto')
    expect(scrollbarMeasurement!.thumbBackground).not.toBe('rgba(0, 0, 0, 0)')
    if (scrollbarMeasurement!.supportsWebKitScrollbars) {
      expect([null, 'auto']).toContain(scrollbarMeasurement!.standardScrollbarColor)
    } else {
      expect(scrollbarMeasurement!.standardScrollbarColor).not.toBe('auto')
    }
  }
})

test('keeps virtualized desktop lists scrolling forward', async ({ page }) => {
  await gotoBuildPlanner(page, { height: 768, width: 1366 })

  const resultsList = page.getByTestId('results-list')

  await expect(resultsList.getByTestId('perk-row').first()).toBeVisible()
  await expect
    .poll(async () => resultsList.getByTestId('perk-row').evaluateAll((rows) => rows.length))
    .toBeLessThan(60)
  await expectScrollStepsDoNotMoveBackward({
    page,
    scrollDelta: 240,
    selector: '[data-testid="results-list"]',
    stepCount: 12,
  })

  await gotoBuildPlannerUrl(page, denseDesktopBuildUrl, { height: 768, width: 1366 })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()

  const backgroundFitPanel = getBackgroundFitPanel(page)

  await ensureBackgroundFitPanelExpanded(backgroundFitPanel)
  await expectBackgroundFitCalculationComplete(backgroundFitPanel)
  await expect(backgroundFitPanel.getByTestId('background-fit-card').first()).toBeVisible()
  await expectScrollStepsDoNotMoveBackward({
    page,
    scrollDelta: 220,
    selector: '[data-testid="background-fit-panel-body"]',
    stepCount: 6,
  })
})

test('uses normal page scrolling on mobile while keeping core controls usable', async ({
  page,
}) => {
  await gotoBuildPlanner(page, { height: 740, width: 360 })
  await expectNoDocumentHorizontalOverflow(page)

  await expect
    .poll(async () =>
      page.evaluate(() => ({
        documentOverflow: window.getComputedStyle(document.documentElement).overflowY,
        documentScrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
      })),
    )
    .toMatchObject({
      documentOverflow: 'auto',
    })

  const scrollableDocumentHeight = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  )
  expect(scrollableDocumentHeight).toBeGreaterThan(600)

  const mobileSectionTops = await page.evaluate(() => {
    function getElementTop(selector: string) {
      const element = document.querySelector(selector)

      if (!(element instanceof HTMLElement)) {
        throw new Error(`Missing mobile section for selector ${selector}.`)
      }

      return element.getBoundingClientRect().top
    }

    return {
      backgroundFit: getElementTop('[data-testid="background-fit-panel"]'),
      buildPlanner: getElementTop('[aria-label="Build planner"]'),
      filters: getElementTop('[data-testid="category-sidebar"]'),
      details: getElementTop('[data-testid="detail-panel"]'),
      results: getElementTop('[data-testid="results-panel"]'),
    }
  })

  expect(mobileSectionTops.buildPlanner).toBeLessThan(mobileSectionTops.results)
  expect(mobileSectionTops.results).toBeLessThan(mobileSectionTops.details)
  expect(mobileSectionTops.details).toBeLessThan(mobileSectionTops.filters)
  expect(mobileSectionTops.filters).toBeLessThan(mobileSectionTops.backgroundFit)
  expect(mobileSectionTops.buildPlanner).toBeLessThan(300)

  await page.evaluate(() => window.scrollTo(0, 640))
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)

  await page.getByLabel('Search perks').fill('student')
  await expect(page.getByRole('button', { name: 'Inspect Student' })).toBeVisible()
  await page.getByRole('button', { name: 'Add Student to build from results' }).click()
  await expect(
    getBuildPerksBar(page).getByRole('button', {
      name: 'Student, view from build planner',
    }),
  ).toBeVisible()
})

test('virtualizes unfiltered phone results without restoring the nested scroll trap', async ({
  page,
}) => {
  await gotoBuildPlanner(page, { height: 844, width: 390 })
  await page.getByRole('button', { name: 'Show all categories' }).click()
  await expectNoDocumentHorizontalOverflow(page)

  await expect(page.getByTestId('results-list').getByTestId('perk-row').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Show \d+ more perks/u })).toHaveCount(0)
  let initialPhoneResultsMetrics: {
    documentScrollHeight: number
    resultsListOverflowY: string
    resultRowCount: number
  } | null = null
  await expect
    .poll(async () => {
      const metrics = await page.evaluate(() => {
        const resultsList = document.querySelector(
          '[data-testid="results-list"]',
        ) as HTMLElement | null

        if (resultsList === null) {
          throw new Error('Missing phone result virtualization target.')
        }

        return {
          documentScrollHeight: document.documentElement.scrollHeight,
          resultsListOverflowY: window.getComputedStyle(resultsList).overflowY,
          resultRowCount: resultsList.querySelectorAll('[data-testid="perk-row"]').length,
        }
      })
      const isReady =
        metrics.resultRowCount > 4 &&
        metrics.resultRowCount < 40 &&
        metrics.resultsListOverflowY === 'visible' &&
        metrics.documentScrollHeight > 30000

      if (isReady) {
        initialPhoneResultsMetrics = metrics
      }

      return isReady
    })
    .toBe(true)
  expect(initialPhoneResultsMetrics).not.toBeNull()

  await page.getByLabel('Search perks').fill('Student')
  await expect(page.getByRole('button', { name: 'Inspect Student' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Show \d+ more perks/u })).toHaveCount(0)
  await expect(page.getByTestId('results-list').getByTestId('perk-row')).toHaveCount(1)

  await gotoBuildPlanner(page, { height: 740, width: 761 })
  await page.getByRole('button', { name: 'Show all categories' }).click()
  await expect(page.getByRole('button', { name: /Show \d+ more perks/u })).toHaveCount(0)
  // Scrollbar widths can keep WebKit in the phone layout at this boundary.
  // Check that scrolling reaches more perks, not a browser-dependent overscan row count.
  await page.getByLabel('Search perks').scrollIntoViewIfNeeded()
  const resultsList = page.getByTestId('results-list')
  const renderedPerkNames = resultsList.getByTestId('perk-name')
  await expect(resultsList.getByTestId('perk-row').first()).toBeInViewport()
  await expect
    .poll(() => resultsList.evaluate((element) => element.scrollHeight))
    .toBeGreaterThan(30000)
  const initialPerkNames = await renderedPerkNames.allTextContents()
  await resultsList.evaluate((element) => {
    if (getComputedStyle(element).overflowY === 'visible') {
      window.scrollTo(
        0,
        element.getBoundingClientRect().top + window.scrollY + element.scrollHeight / 2,
      )
    } else {
      element.scrollTop = element.scrollHeight / 2
    }
  })
  await expect
    .poll(async () => {
      const currentPerkNames = await renderedPerkNames.allTextContents()
      return (
        currentPerkNames.some((name) => !initialPerkNames.includes(name)) &&
        new Set([...initialPerkNames, ...currentPerkNames]).size > 8 &&
        currentPerkNames.length < 40
      )
    })
    .toBe(true)
})

test('keeps dense mobile builds compact without pushing search multiple screens down', async ({
  page,
}) => {
  for (const expectation of [
    {
      maximumSearchTop: 760,
      minimumPlannerBoardOverflow: 80,
      viewportSize: { height: 844, width: 390 },
    },
    {
      maximumSearchTop: 700,
      minimumPlannerBoardOverflow: 80,
      viewportSize: { height: 568, width: 320 },
    },
  ]) {
    await gotoBuildPlannerUrl(page, denseDesktopBuildUrl, expectation.viewportSize)
    await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
    await expectNoDocumentHorizontalOverflow(page)
    await expect(page.getByText('12 perks picked.')).toBeVisible()
    await expect(page.getByLabel('Search perks')).toBeVisible()
    await expectPlannerGroupTilesSettled(page)

    const denseMobileMetrics = await page.evaluate(() => {
      const planner = document.querySelector('[aria-label="Build planner"]') as HTMLElement | null
      const plannerBoard = document.querySelector(
        '[data-testid="planner-board"]',
      ) as HTMLElement | null
      const searchInput = document.querySelector(
        '[aria-label="Search perks"]',
      ) as HTMLElement | null
      const saveButton = document.querySelector(
        'button[aria-label="Saved builds"]',
      ) as HTMLElement | null

      if (
        planner === null ||
        plannerBoard === null ||
        searchInput === null ||
        saveButton === null
      ) {
        throw new Error('Missing dense mobile layout metric target.')
      }

      return {
        plannerBoardOverflow: plannerBoard.scrollHeight - plannerBoard.clientHeight,
        plannerBoardOverflowY: window.getComputedStyle(plannerBoard).overflowY,
        plannerHeight: planner.getBoundingClientRect().height,
        saveButtonHeight: saveButton.getBoundingClientRect().height,
        searchTop: searchInput.getBoundingClientRect().top,
      }
    })

    expect(denseMobileMetrics.plannerBoardOverflow).toBeGreaterThanOrEqual(
      expectation.minimumPlannerBoardOverflow,
    )
    expect(denseMobileMetrics.plannerBoardOverflowY).toBe('auto')
    expect(denseMobileMetrics.searchTop).toBeLessThanOrEqual(expectation.maximumSearchTop)
    expect(denseMobileMetrics.saveButtonHeight).toBeGreaterThanOrEqual(40)
    expect(denseMobileMetrics.plannerHeight).toBeLessThanOrEqual(
      expectation.viewportSize.height * 0.9,
    )
  }
})

test('lets the mobile document scroll with wheel input over results', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === 'mobile-webkit-iphone',
    'Mobile WebKit does not support Playwright wheel input.',
  )

  await gotoBuildPlanner(page, { height: 844, width: 390 })
  await expectNoDocumentHorizontalOverflow(page)

  const wheelTarget = await page.evaluate(() => {
    const resultsList = document.querySelector('[data-testid="results-list"]') as HTMLElement | null

    if (resultsList === null) {
      throw new Error('Missing results list.')
    }

    const rectangle = resultsList.getBoundingClientRect()

    return {
      x: rectangle.left + rectangle.width / 2,
      y: Math.min(rectangle.top + 60, window.innerHeight - 24),
    }
  })

  await page.mouse.move(wheelTarget.x, wheelTarget.y)
  await page.mouse.wheel(0, 900)

  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const resultsList = document.querySelector(
          '[data-testid="results-list"]',
        ) as HTMLElement | null

        if (resultsList === null) {
          throw new Error('Missing results list.')
        }

        return resultsList.scrollTop
      }),
    )
    .toBe(0)
})

test('keeps key mobile touch targets large enough', async ({ page }) => {
  await gotoBuildPlanner(page, { height: 844, width: 390 })
  await searchPerks(page, 'Blacksmiths Technique')

  const touchTargetMetrics = await readMobileTouchTargetMetrics(page)

  for (const touchTargetMetric of touchTargetMetrics) {
    expect(touchTargetMetric.width, `${touchTargetMetric.name} width`).toBeGreaterThanOrEqual(40)
    expect(touchTargetMetric.height, `${touchTargetMetric.name} height`).toBeGreaterThanOrEqual(40)
  }
})

test('keeps mobile background fit cards compact while preserving tap targets', async ({ page }) => {
  await gotoBuildPlannerUrl(page, denseDesktopBuildUrl, { height: 844, width: 390 })
  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expectNoDocumentHorizontalOverflow(page)
  await expect(page.getByTestId('background-fit-card').nth(4)).toBeAttached()

  const backgroundFitCardMetrics = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>('[data-testid="background-fit-card"]')]
      .slice(0, 5)
      .map((card) => {
        const header = card.querySelector<HTMLElement>('[class*="backgroundFitCardHeaderMain"]')
        const inspectButton = card.querySelector<HTMLElement>('button')
        const cardRectangle = card.getBoundingClientRect()
        const inspectButtonRectangle = inspectButton?.getBoundingClientRect()

        return {
          inspectButtonHeight: inspectButtonRectangle?.height ?? 0,
          inspectButtonWidth: inspectButtonRectangle?.width ?? 0,
          headerDirection: header === null ? '' : window.getComputedStyle(header).flexDirection,
          height: cardRectangle.height,
        }
      })

    const backgroundFitResults = document.querySelector(
      '[data-testid="background-fit-panel-body"]',
    ) as HTMLElement | null

    return {
      cards,
      scrollHeight: backgroundFitResults?.scrollHeight ?? Number.POSITIVE_INFINITY,
    }
  })

  expect(backgroundFitCardMetrics.cards).toHaveLength(5)
  expect(backgroundFitCardMetrics.scrollHeight).toBeLessThan(20000)

  for (const cardMetric of backgroundFitCardMetrics.cards) {
    expect(cardMetric.height).toBeLessThanOrEqual(130)
    expect(cardMetric.headerDirection).toBe('row')
    expect(cardMetric.inspectButtonHeight).toBeGreaterThanOrEqual(40)
    expect(cardMetric.inspectButtonWidth).toBeGreaterThanOrEqual(40)
  }
})

test('keeps collapsed background fit content out of the keyboard order', async ({ page }) => {
  await gotoBuildPlanner(page, { height: 844, width: 390 })
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')
  await page.getByRole('button', { name: 'Collapse background fit' }).click()

  const hiddenFocusHits: string[] = []

  for (let tabIndex = 0; tabIndex < 70; tabIndex += 1) {
    await page.keyboard.press('Tab')
    const activeElementHiddenAncestor = await page.evaluate(() => {
      const activeElement = document.activeElement

      if (!(activeElement instanceof HTMLElement)) {
        return null
      }

      return (
        activeElement.closest('[hidden]')?.getAttribute('class') ??
        activeElement.closest('[aria-hidden="true"]')?.getAttribute('class') ??
        null
      )
    })

    if (activeElementHiddenAncestor !== null) {
      hiddenFocusHits.push(activeElementHiddenAncestor)
    }
  }

  expect(hiddenFocusHits).toEqual([])
})

test('keeps desktop rail bodies mounted and anchored for open and close animation', async ({
  page,
}) => {
  await gotoBuildPlanner(page, { height: 900, width: 1440 })
  await searchPerks(page, 'Axe Mastery')
  await addPerkToBuildFromResults(page, 'Axe Mastery')

  const backgroundFitPanel = getBackgroundFitPanel(page)
  const backgroundFitRailButton = backgroundFitPanel.getByRole('button', {
    name: 'Collapse background fit',
  })
  const backgroundFitPanelBody = backgroundFitPanel.getByTestId('background-fit-panel-content')
  const categorySidebar = page.getByTestId('category-sidebar')
  const categorySidebarBody = page.getByTestId('category-sidebar-body')
  const categorySidebarRailButton = page.getByRole('button', {
    name: 'Collapse category filters',
  })

  await expect
    .poll(async () =>
      categorySidebar.evaluate((element) => {
        const sidebarBox = element.getBoundingClientRect()
        const bodyBox = element
          .querySelector('[data-testid="category-sidebar-body"]')
          ?.getBoundingClientRect()
        const buttonBox = element
          .querySelector('button[aria-label="Collapse category filters"]')
          ?.getBoundingClientRect()

        if (!bodyBox || !buttonBox) {
          return false
        }

        return (
          Math.abs(buttonBox.left - sidebarBox.left) <= 1 && buttonBox.right <= bodyBox.left + 1
        )
      }),
    )
    .toBe(true)
  await expect
    .poll(async () =>
      backgroundFitPanel.evaluate((element) => {
        const bodyBox = element
          .querySelector('[data-testid="background-fit-panel-content"]')
          ?.getBoundingClientRect()
        const buttonBox = element
          .querySelector('button[aria-label="Collapse background fit"]')
          ?.getBoundingClientRect()

        return bodyBox && buttonBox ? bodyBox.right <= buttonBox.left + 1 : false
      }),
    )
    .toBe(true)

  await categorySidebarRailButton.click()
  await backgroundFitRailButton.click()

  await expect(categorySidebarBody).toHaveAttribute('aria-hidden', 'true')
  await expect(categorySidebarBody).toHaveAttribute('inert', '')
  await expect(categorySidebarBody).not.toHaveAttribute('hidden')
  await expect(backgroundFitPanelBody).toHaveAttribute('aria-hidden', 'true')
  await expect(backgroundFitPanelBody).toHaveAttribute('inert', '')
  await expect(backgroundFitPanelBody).not.toHaveAttribute('hidden')
})
