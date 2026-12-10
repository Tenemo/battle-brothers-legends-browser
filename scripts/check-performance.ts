import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { launch } from 'chrome-launcher'
import { chromium } from '@playwright/test'
import lighthouse, { desktopConfig } from 'lighthouse'
import { auditPages, auditPlanner } from './planner-audit.ts'

const timingBudgets = { performance: 90, fcp: 2000, lcp: 2500, tbt: 300, cls: 0.1 }
const transferBudgets = {
  home: { scriptBytes: 320 * 1024, imageBytes: 160 * 1024 },
  'dense-build': { scriptBytes: 480 * 1024, imageBytes: 420 * 1024 },
}

async function measureRankingUpdate(baseUrl: string, route: string, mode: string) {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: mode === 'mobile' ? { width: 390, height: 844 } : { width: 1366, height: 800 },
    })
    await page.goto(new URL(route, baseUrl).href)
    await page.waitForFunction(
      () => document.documentElement.dataset.battleBrothersAppReady === 'true',
    )
    const expand = page.getByRole('button', { name: 'Expand background fit' })
    if (await expand.isVisible()) await expand.click()
    const status = page.locator('[data-testid="background-fit-status"][data-loading="false"]')
    const picked = new URL(route, baseUrl).searchParams.get('build')!.split(',').length
    const waitForRanking = async (count: number) => {
      await page
        .getByTestId('background-fit-summary-value')
        .filter({ hasText: new RegExp('/' + count + '$') })
        .first()
        .waitFor({ timeout: 90000 })
      await status.waitFor({ timeout: 90000 })
    }
    await waitForRanking(picked)
    await page.getByLabel('Search perks').fill('Clarity')
    const add = page.getByRole('button', { name: 'Add Clarity to build from results', exact: true })
    await add.scrollIntoViewIfNeeded()
    const start = performance.now()
    await add.click()
    await page
      .getByRole('button', { name: 'Remove Clarity from build from results', exact: true })
      .waitFor()
    await waitForRanking(picked + 1)
    return Math.round(performance.now() - start)
  } finally {
    await browser.close()
  }
}
await auditPlanner('performance', async (baseUrl, reports) => {
  const failures: string[] = []
  const summary = []
  for (const mode of ['mobile', 'desktop']) {
    for (const { name, route } of auditPages) {
      const budgets = { ...timingBudgets, ...transferBudgets[name] }
      const samples: Record<keyof typeof budgets | 'controlsReady', number>[] = []
      for (let run = 1; run <= 3; run++) {
        const chrome = await launch({ chromeFlags: ['--headless=new', '--disable-dev-shm-usage'] })
        try {
          const result = await lighthouse(
            new URL(route, baseUrl).href,
            {
              port: chrome.port,
              onlyCategories: ['performance'],
              output: ['json', 'html'],
              logLevel: 'error',
            },
            mode === 'desktop' ? desktopConfig : undefined,
          )
          if (!result || result.lhr.runtimeError)
            throw new Error(result?.lhr.runtimeError?.message ?? 'Lighthouse returned no report')
          const prefix = path.join(reports, mode + '-' + name + '-' + run)
          await Promise.all([
            writeFile(prefix + '.json', result.report[0]),
            writeFile(prefix + '.html', result.report[1]),
          ])
          const { categories, audits } = result.lhr
          const metric = (id: string) => audits[id].numericValue ?? NaN
          const timings = audits['user-timings'].details
          const ready =
            timings?.type === 'table'
              ? timings.items.find((item) => item.name === 'planner-controls-ready')?.startTime
              : undefined
          const resources = audits['resource-summary'].details
          const bytes = (type: string) =>
            Number(
              resources?.type === 'table'
                ? resources.items.find((item) => item.resourceType === type)?.transferSize
                : NaN,
            )
          samples.push({
            performance: (categories.performance.score ?? NaN) * 100,
            fcp: metric('first-contentful-paint'),
            lcp: metric('largest-contentful-paint'),
            tbt: metric('total-blocking-time'),
            cls: metric('cumulative-layout-shift'),
            controlsReady: Number(ready),
            scriptBytes: bytes('script'),
            imageBytes: bytes('image'),
          })
        } finally {
          await chrome.kill()
        }
      }
      const median = Object.fromEntries(
        (Object.keys(samples[0]) as (keyof (typeof samples)[0])[]).map((key) => [
          key,
          samples.map((sample) => sample[key]).sort((a, b) => a - b)[1],
        ]),
      )
      for (const sample of samples)
        if (!Object.values(sample).every(Number.isFinite))
          failures.push(mode + ' ' + name + ': missing measurement ' + JSON.stringify(sample))
      for (const [key, limit] of Object.entries(budgets)) {
        if (key === 'performance' ? median[key] < limit : median[key] > limit)
          failures.push(
            mode + ' ' + name + ': ' + key + ' ' + median[key] + ' (limit ' + limit + ')',
          )
      }
      const rankingUpdateMs =
        name === 'dense-build' ? await measureRankingUpdate(baseUrl, route, mode) : undefined
      summary.push({ mode, name, samples, median, budgets, rankingUpdateMs })
      console.log(mode, name, {
        ...median,
        ...(rankingUpdateMs === undefined ? {} : { rankingUpdateMs }),
      })
      await writeFile(
        path.join(reports, 'summary.json'),
        JSON.stringify({ summary, failures }, null, 2),
      )
    }
  }
  if (failures.length) throw new Error(failures.join('\n'))
})
