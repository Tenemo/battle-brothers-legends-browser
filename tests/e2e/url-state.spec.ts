import { expect, test } from '@playwright/test'
import {
  addPerkToBuildFromResults,
  expectSearchParam,
  expectSearchParamValues,
  getBuildIndividualGroupsList,
  getBuildPerksBar,
  getBuildSharedGroupsList,
  getSidebarPerkGroupButton,
  gotoBuildPlanner,
  gotoBuildPlannerUrl,
  inspectPerkFromResults,
  searchPerks,
  selectPerkGroup,
} from './support/build-planner-page'

test('stores readable filters and build state in the url and restores them on a shared link', async ({
  page,
}) => {
  await gotoBuildPlanner(page)

  await page.getByRole('button', { name: 'Enable category Traits' }).click()
  await selectPerkGroup(page, 'Calm')
  await searchPerks(page, 'Perfect Focus')
  await inspectPerkFromResults(page, 'Perfect Focus')
  await addPerkToBuildFromResults(page, 'Perfect Focus')

  await searchPerks(page, 'Clarity')
  await inspectPerkFromResults(page, 'Clarity')
  await addPerkToBuildFromResults(page, 'Clarity')
  await page.getByRole('button', { name: 'Enable category Magic' }).click()
  await expect(getBuildPerksBar(page).getByText('Clarity')).toBeVisible()
  await expect.poll(() => page.url()).toContain('build=Perfect+Focus,Clarity')
  await expect.poll(() => page.url()).toContain('category=Magic')

  const savedUrl = page.url()

  expect(savedUrl).not.toContain('search=')
  expect(savedUrl).not.toContain('tier=')
  expect(savedUrl).toContain('category=Magic')
  expect(savedUrl).not.toContain('group-traits')
  expect(savedUrl).not.toContain('group-magic')
  expect(savedUrl).toContain('build=Perfect+Focus,Clarity')
  expect(savedUrl).not.toContain('origin-backgrounds')
  expect(savedUrl).not.toContain('event-backgrounds')
  await expectSearchParamValues(page, 'category', ['Magic'])
  await expectSearchParamValues(page, 'build', ['Perfect Focus,Clarity'])
  await expectSearchParam(page, 'search', null)
  await expectSearchParam(page, 'origin-backgrounds', null)
  await expectSearchParam(page, 'event-backgrounds', null)

  const sharedPage = await page.context().newPage()

  try {
    await gotoBuildPlannerUrl(sharedPage, savedUrl, { width: 900, height: 720 })

    await expect(sharedPage.getByLabel('Search perks')).toHaveValue('')
    await expect(sharedPage.getByLabel('Filter by tier')).toHaveCount(0)
    await expect(sharedPage.getByRole('button', { name: 'Enable category Traits' })).toBeVisible()
    await expect(sharedPage.getByRole('button', { name: 'Disable category Magic' })).toBeVisible()
    await expect(getSidebarPerkGroupButton(sharedPage, 'Calm')).toHaveCount(0)
    await expect(getSidebarPerkGroupButton(sharedPage, 'Deadeye')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(getBuildPerksBar(sharedPage).getByText('Perfect Focus')).toBeVisible()
    await expect(getBuildPerksBar(sharedPage).getByText('Clarity')).toBeVisible()
    await expect(
      getBuildSharedGroupsList(sharedPage).getByText('Calm', { exact: true }),
    ).toBeVisible()
    await expect(
      getBuildSharedGroupsList(sharedPage).getByText('Perfect Focus', { exact: true }),
    ).toBeVisible()
    await expect(
      getBuildSharedGroupsList(sharedPage).getByText('Clarity', { exact: true }),
    ).toBeVisible()
    await expect(
      getBuildIndividualGroupsList(sharedPage).getByText('Deadeye', { exact: true }),
    ).toBeVisible()
    await expect(
      getBuildIndividualGroupsList(sharedPage).getByText('Perfect Focus', { exact: true }),
    ).toBeVisible()
  } finally {
    await sharedPage.close()
  }
})

test('preserves both Underdog meanings and must-have priority in merged legacy links', async ({
  page,
}) => {
  await gotoBuildPlannerUrl(
    page,
    '/?build=Entice,Revolt,Underdog,Underdog--perk.legend_underdog,Barter&optional=Revolt',
  )
  for (const name of ['Ironside', 'Underdog', 'Manipulative'])
    await expect(getBuildPerksBar(page).getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Barter' })).toBeVisible()
  await expectSearchParam(page, 'optional', null)
})

test('restores duplicate-name build perks from disambiguated shared links', async ({ page }) => {
  await gotoBuildPlannerUrl(
    page,
    '/?build=Chain+Lightning--perk.legend_chain_lightning,Chain+Lightning--perk.legend_magic_chain_lightning',
    { width: 900, height: 720 },
  )

  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expect(page.getByText('1 perk picked.')).toBeVisible()
  await expect(
    getBuildPerksBar(page).getByRole('button', {
      name: 'Chain Lightning, view from build planner',
    }),
  ).toHaveCount(1)
  await expectSearchParam(page, 'build', 'Chain Lightning')
  await expectSearchParam(page, 'origin-backgrounds', null)
  await expectSearchParam(page, 'event-backgrounds', null)
})

test('restores renamed perks from legacy shared links', async ({ page }) => {
  await gotoBuildPlannerUrl(
    page,
    '/?build=Double+Strike,Daze--perk.legend_daze,Daze--perk.legend_magic_daze&optional=Double+Strike,Daze--perk.legend_magic_daze',
    { width: 900, height: 720 },
  )

  await expect(page.getByRole('heading', { level: 1, name: 'Build planner' })).toBeVisible()
  await expect(page.getByText('3 perks picked.')).toBeVisible()
  await expect(
    getBuildPerksBar(page).getByRole('button', {
      name: 'Flux, view from build planner',
    }),
  ).toHaveCount(1)
  await expect(
    getBuildPerksBar(page).getByRole('button', {
      name: 'Stupefy, view from build planner',
    }),
  ).toHaveCount(1)
  await expectSearchParam(page, 'build', 'Flux,Cacophony,Stupefy')
  await expectSearchParam(page, 'optional', 'Flux,Stupefy')
})
