import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { JSDOM } from 'jsdom'
import { auditPages, auditPlanner } from './planner-audit.ts'

await auditPlanner('html', async (baseUrl, reports) => {
  const snapshots: string[] = []
  const failures: string[] = []
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const { name, route } of auditPages) {
      const page = await browser.newPage({
        viewport: { width: name === 'home' ? 1600 : 1366, height: 800 },
      })
      const url = new URL(route, baseUrl)
      const response = await page.goto(url.href)
      if (!response?.ok()) throw new Error('Failed to fetch ' + url.href)
      const source = await response.text()
      const dom = new JSDOM(source, { url: url.href })
      try {
        const doc = dom.window.document
        if (!doc.documentElement.lang) failures.push(name + ': missing language')
        for (const selector of [
          'title',
          'meta[name="description"]',
          'link[rel="canonical"]',
          'meta[property="og:image"]',
          'script[type="application/ld+json"]',
        ]) {
          if (doc.querySelectorAll(selector).length !== 1)
            failures.push(name + ': expected exactly one ' + selector)
        }
        const canonical = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
        const openGraphUrl = doc.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content
        const image = doc.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content
        // Shared builds have a build-specific social URL and use the home page as their canonical.
        if (!canonical || !openGraphUrl || canonical !== new URL('/', openGraphUrl).href)
          failures.push(name + ': expected the home canonical on the social URL origin')
        if (
          openGraphUrl &&
          openGraphUrl !== doc.querySelector<HTMLMetaElement>('meta[name="twitter:url"]')?.content
        )
          failures.push(name + ': social page URLs must agree')
        if (name === 'home' && canonical !== openGraphUrl)
          failures.push(name + ': unexpected shared-build social URL')
        if (
          name === 'dense-build' &&
          openGraphUrl !== canonical &&
          (!openGraphUrl ||
            !new URL(openGraphUrl).searchParams.has('build') ||
            !doc.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content.includes('noindex'))
        )
          failures.push(name + ': expected a noindex build-specific social URL')
        if (
          !image ||
          image !== doc.querySelector<HTMLMetaElement>('meta[name="twitter:image"]')?.content
        )
          failures.push(name + ': social image URLs must agree')
        if (
          !doc.title.trim() ||
          !doc.querySelector<HTMLMetaElement>('meta[name="description"]')?.content.trim()
        )
          failures.push(name + ': empty title or description')
        const jsonLd = doc.querySelector('script[type="application/ld+json"]')
        if (jsonLd) JSON.parse(jsonLd.textContent ?? '')
        for (const link of doc.querySelectorAll<HTMLLinkElement>(
          'link[rel="modulepreload"],link[rel="preload"],link[rel="icon"]',
        )) {
          const asset = await page.request.get(link.href)
          if (!asset.ok() || asset.headers()['content-type']?.includes('text/html'))
            failures.push(name + ': missing asset ' + link.href)
          await asset.dispose()
        }
      } finally {
        dom.window.close()
      }
      const save = async (state: string, html: string) => {
        const file = path.join(reports, name + '-' + state + '.html')
        await writeFile(file, html)
        snapshots.push(file)
      }
      await save('served', source)
      await page.waitForFunction(
        () => document.documentElement.dataset.battleBrothersAppReady === 'true',
      )
      await page.getByRole('heading', { name: 'Build planner', level: 1 }).waitFor()
      if (name === 'dense-build') {
        const expand = page.getByRole('button', { name: 'Expand background fit' })
        if (await expand.isVisible()) await expand.click()
      }
      await page.getByTestId('background-fit-card').first().waitFor()
      await save('interactive', await page.content())
      if (name === 'dense-build') {
        await page.getByTestId('background-fit-card').first().getByRole('button').first().click()
        await page.getByRole('button', { name: 'Background details' }).click()
        await save('background-details', await page.content())
      }
      if (name === 'home') {
        await page.getByRole('button', { name: 'Professions', exact: true }).click()
        await page.getByRole('dialog', { name: 'Profession planner' }).waitFor()
        await save('professions', await page.content())
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Saved builds', exact: true }).click()
        await page.getByRole('dialog', { name: 'Saved builds' }).waitFor()
        await save('saved-builds', await page.content())
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
  const require = createRequire(import.meta.url)
  const result = spawnSync(
    process.execPath,
    [require.resolve('vnu-jar'), '--errors-only', '--format', 'json', '--stdout', ...snapshots],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  )
  if (result.error) throw result.error
  await writeFile(path.join(reports, 'nu.json'), result.stdout)
  if (result.status !== 0) failures.push(result.stderr || result.stdout || 'Nu validator failed')
  if (failures.length) throw new Error(failures.join('\n'))
  console.log('Validated ' + snapshots.length + ' HTML snapshots.')
})
