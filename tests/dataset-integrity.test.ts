import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'
import legendsBackgroundFitDatasetJson from '../src/data/legends-background-fit.json'
import legendsPerkCatalogDatasetJson from '../src/data/legends-perk-catalog.json'
import professions from '../src/data/legends-professions.json'
import legendsPlannerMetadataDatasetJson from '../src/data/legends-planner-metadata.json'
import { collectRequiredGameIconPaths } from '../scripts/legends-icon-sync.ts'
import { getPerkGroupCount, hydrateCatalogPerks } from '../src/lib/legends-data'
import { filterAndSortPerks } from '../src/lib/perk-search'
import type {
  LegendsBackgroundFitBackgroundDefinition,
  LegendsBackgroundFitDataset,
  LegendsPerkCatalogDataset,
  LegendsPerkCatalogRecord,
  LegendsPlannerMetadataDataset,
} from '../src/types/legends-perks'

const legendsBackgroundFitDataset = legendsBackgroundFitDatasetJson as LegendsBackgroundFitDataset
const legendsPerkCatalogDataset = legendsPerkCatalogDatasetJson as LegendsPerkCatalogDataset
const legendsPlannerMetadataDataset =
  legendsPlannerMetadataDatasetJson as LegendsPlannerMetadataDataset

const expectedDuplicatePerkNamesByName = new Map<string, string[]>()

const expectedPerksWithoutDescriptions = new Set(['perk.battering_ram', 'perk.captain'])

const expectedPerksWithoutPlacements = new Set([
  'perk.bags_and_belts',
  'perk.battering_ram',
  'perk.captain',
  'perk.footwork',
  'perk.legend_channeled_power',
  'perk.legend_conservation',
  'perk.legend_death_touch',
  'perk.legend_escape_artist',
  'perk.legend_horse_bitting',
  'perk.legend_horse_charge',
  'perk.legend_horse_collection',
  'perk.legend_horse_desensitization',
  'perk.legend_horse_flying_change',
  'perk.legend_horse_impulsion',
  'perk.legend_horse_lead_change',
  'perk.legend_horse_leg_control',
  'perk.legend_horse_liberty',
  'perk.legend_horse_longeing',
  'perk.legend_horse_movement',
  'perk.legend_horse_parthian_shot',
  'perk.legend_horse_passage',
  'perk.legend_horse_piaffe',
  'perk.legend_horse_pirouette',
  'perk.legend_horse_tempi_change',
  'perk.legend_mastery_shields',
  'perk.legend_pacifist',
  'perk.legend_possession',
  'perk.legend_raise_undead',
  'perk.legend_specialist_cultist',
  'perk.legend_throw_sand',
  'perk.legend_zombie_bite',
  'perk.rotation',
  'perk.stalwart',
  'perk.sundering_strikes',
])

function getDuplicatePerkNames(
  perks: Array<Pick<LegendsPerkCatalogRecord, 'id' | 'perkName'>>,
): Map<string, string[]> {
  const perkIdsByName = new Map<string, string[]>()

  for (const perk of perks) {
    perkIdsByName.set(perk.perkName, [...(perkIdsByName.get(perk.perkName) ?? []), perk.id])
  }

  return new Map([...perkIdsByName.entries()].filter(([, perkIds]) => perkIds.length > 1))
}

function getDuplicateBackgroundFitTreeEntries(
  backgroundFitBackgrounds: LegendsBackgroundFitBackgroundDefinition[],
): string[] {
  const duplicateEntries: string[] = []

  for (const backgroundFitBackground of backgroundFitBackgrounds) {
    for (const [categoryName, categoryDefinition] of Object.entries(
      backgroundFitBackground.categories,
    )) {
      const seenPerkGroupIds = new Set<string>()

      for (const perkGroupId of categoryDefinition?.perkGroupIds ?? []) {
        if (seenPerkGroupIds.has(perkGroupId)) {
          duplicateEntries.push(
            `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${categoryName}::${perkGroupId}`,
          )
        }

        seenPerkGroupIds.add(perkGroupId)
      }
    }
  }

  return duplicateEntries.toSorted((leftEntry, rightEntry) => leftEntry.localeCompare(rightEntry))
}

function getUnstableBackgroundMetadataEntries(
  backgroundFitBackgrounds: LegendsBackgroundFitBackgroundDefinition[],
): string[] {
  const unstableEntries: string[] = []

  for (const backgroundFitBackground of backgroundFitBackgrounds) {
    const nameLists = [
      ['background type', backgroundFitBackground.backgroundTypeNames],
      ['excluded trait', backgroundFitBackground.excludedTraitNames],
      ['guaranteed trait', backgroundFitBackground.guaranteedTraitNames],
      ['excluded talent attribute', backgroundFitBackground.excludedTalentAttributeNames],
    ] as const

    for (const [nameListLabel, names] of nameLists) {
      const sortedUniqueNames = [...new Set(names)].toSorted((leftName, rightName) =>
        leftName.localeCompare(rightName),
      )

      if (names.join('::') !== sortedUniqueNames.join('::')) {
        unstableEntries.push(
          `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${nameListLabel}`,
        )
      }
    }

    const traitLists = [
      [
        'excluded trait records',
        backgroundFitBackground.excludedTraits,
        backgroundFitBackground.excludedTraitNames,
      ],
      [
        'guaranteed trait records',
        backgroundFitBackground.guaranteedTraits,
        backgroundFitBackground.guaranteedTraitNames,
      ],
    ] as const

    for (const [traitListLabel, traits, traitNames] of traitLists) {
      const traitRecordNames = traits.map((trait) => trait.traitName)

      if (traitRecordNames.join('::') !== traitNames.join('::')) {
        unstableEntries.push(
          `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${traitListLabel}`,
        )
      }
    }
  }

  return unstableEntries.toSorted((leftEntry, rightEntry) => leftEntry.localeCompare(rightEntry))
}

function getDuplicateCampResourceModifierEntries(
  backgroundFitBackgrounds: LegendsBackgroundFitBackgroundDefinition[],
): string[] {
  const duplicateEntries: string[] = []

  for (const backgroundFitBackground of backgroundFitBackgrounds) {
    const seenModifierKeys = new Set<string>()

    for (const modifier of backgroundFitBackground.campResourceModifiers) {
      if (modifier.value === 0) {
        duplicateEntries.push(
          `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${modifier.modifierKey}::zero`,
        )
      }

      if (seenModifierKeys.has(modifier.modifierKey)) {
        duplicateEntries.push(
          `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${modifier.modifierKey}`,
        )
      }

      seenModifierKeys.add(modifier.modifierKey)
    }
  }

  return duplicateEntries.toSorted((leftEntry, rightEntry) => leftEntry.localeCompare(rightEntry))
}

function getMissingBackgroundTraitDescriptionEntries(
  backgroundFitBackgrounds: LegendsBackgroundFitBackgroundDefinition[],
): string[] {
  const missingEntries: string[] = []

  for (const backgroundFitBackground of backgroundFitBackgrounds) {
    const traitGroups = [
      ['excluded trait', backgroundFitBackground.excludedTraits],
      ['guaranteed trait', backgroundFitBackground.guaranteedTraits],
    ] as const

    for (const [traitGroupLabel, traits] of traitGroups) {
      for (const trait of traits) {
        if (!trait.description?.trim()) {
          missingEntries.push(
            `${backgroundFitBackground.backgroundName}::${backgroundFitBackground.sourceFilePath}::${traitGroupLabel}::${trait.traitName}`,
          )
        }
      }
    }
  }

  return missingEntries.toSorted((leftEntry, rightEntry) => leftEntry.localeCompare(rightEntry))
}

describe('generated dataset integrity', () => {
  test('tracks the current Legends release and its Executioner background', () => {
    const executionerBackground = legendsBackgroundFitDataset.backgroundFitBackgrounds.find(
      (background) => background.backgroundId === 'background.executioner',
    )

    expect(legendsBackgroundFitDataset.referenceVersion).toBe('20.0.4')
    expect(executionerBackground).toMatchObject({
      backgroundName: 'Executioner',
      dailyCost: 12,
      excludedTalentAttributeNames: ['Ranged skill'],

      iconPath: 'ui/backgrounds/background_72.png',
    })
    expect(executionerBackground?.categories.Weapon?.perkGroupIds).toEqual([
      'CleaverTree',
      'SwordTree',
      'AxeTree',
      'PolearmTree',
    ])
    expect(legendsPerkCatalogDataset.backgroundSourceTable.backgroundNames).toContain('Executioner')
  })

  test('includes the updated Perfect Focus cost and Battle Flow fatigue recovery', () => {
    const perfectFocus = legendsPerkCatalogDataset.perks.find(
      (perk) => perk.id === 'perk.legend_perfect_focus',
    )
    const battleFlow = legendsPerkCatalogDataset.perks.find(
      (perk) => perk.id === 'perk.battle_flow',
    )

    assert(perfectFocus, 'The perk catalog must include Perfect Focus (perk.legend_perfect_focus)')
    assert(battleFlow, 'The perk catalog must include Battle Flow (perk.battle_flow)')

    expect(perfectFocus.descriptionParagraphs).toContain(
      '• Costs 0 AP and 30 Fatigue, but Fatigue cost will increase by 50% for each subsequent use this combat. The Fatigue cost will be reduced by 50% at the start of each turn down to 30.',
    )
    expect(battleFlow.descriptionParagraphs).toContain(
      'Passive: • Once per turn, upon killing an opponent, reduce current Fatigue by 10% of characters base maximum Fatigue (without modifiers or armor weight).',
    )
  })

  test('keeps only the compact runtime data files in src/data', () => {
    expect(readdirSync(path.join(process.cwd(), 'src', 'data')).toSorted()).toEqual([
      'build-share-seo-data.generated.ts',
      'legends-background-fit.json',
      'legends-perk-catalog.json',
      'legends-planner-metadata.json',
      'legends-professions.json',
    ])
    expect(Object.keys(legendsPerkCatalogDataset)).toEqual([
      'backgroundSourceTable',
      'referenceVersion',
      'perks',
    ])
    expect(Object.keys(legendsPerkCatalogDataset.backgroundSourceTable)).toEqual([
      'backgroundNames',
      'perkGroupIds',
      'perkSourcesByPerkId',
      'probabilities',
    ])
    expect(Object.keys(legendsBackgroundFitDataset)).toEqual([
      'backgroundFitBackgrounds',
      'backgroundFitRules',
      'referenceVersion',
      'perks',
    ])
    expect(Object.keys(legendsPlannerMetadataDataset)).toEqual([
      'availableBackgroundVeteranPerkLevelIntervals',
      'backgroundUrlOptions',
      'referenceVersion',
    ])
  })

  test('keeps catalog and background fit projections aligned', () => {
    const backgroundFitPerksById = new Map(
      legendsBackgroundFitDataset.perks.map((perk) => [perk.id, perk]),
    )

    expect(legendsPerkCatalogDataset.referenceVersion).toBe(
      legendsBackgroundFitDataset.referenceVersion,
    )
    expect(legendsPlannerMetadataDataset.referenceVersion).toBe(
      legendsBackgroundFitDataset.referenceVersion,
    )
    expect(legendsPlannerMetadataDataset.backgroundUrlOptions).toEqual(
      legendsBackgroundFitDataset.backgroundFitBackgrounds.map(
        ({ backgroundId, sourceFilePath }) => ({
          backgroundId,
          sourceFilePath,
        }),
      ),
    )
    expect(backgroundFitPerksById.size).toBe(legendsPerkCatalogDataset.perks.length)
    expect(getPerkGroupCount(legendsPerkCatalogDataset.perks)).toBeGreaterThan(0)

    for (const catalogPerk of legendsPerkCatalogDataset.perks) {
      expect(backgroundFitPerksById.get(catalogPerk.id)).toEqual({
        iconPath: catalogPerk.iconPath,
        id: catalogPerk.id,
        perkName: catalogPerk.perkName,
        placements: catalogPerk.placements,
      })
    }
  })

  test('keeps derived fields out of the catalog data file', () => {
    const derivedFieldEntries = legendsPerkCatalogDataset.perks.flatMap((perk) =>
      ['backgroundSources', 'perkConstName', 'searchText'].flatMap((fieldName) =>
        Object.hasOwn(perk, fieldName) ? [`${perk.id}::${fieldName}`] : [],
      ),
    )
    const placementsWithRawDescriptions = legendsPerkCatalogDataset.perks.flatMap((perk) =>
      perk.placements.filter((placement) => Object.hasOwn(placement, 'perkGroupDescriptions')),
    )

    expect(derivedFieldEntries).toEqual([])
    expect(placementsWithRawDescriptions).toEqual([])
    expect(JSON.stringify(legendsPerkCatalogDataset)).not.toContain('law-abiding fools')
  })

  test('keeps duplicate names and missing generated data explicit', () => {
    expect(getDuplicatePerkNames(legendsPerkCatalogDataset.perks)).toEqual(
      expectedDuplicatePerkNamesByName,
    )
    expect(
      new Set(
        legendsPerkCatalogDataset.perks
          .filter((perk) => perk.descriptionParagraphs.length === 0)
          .map((perk) => perk.id),
      ),
    ).toEqual(expectedPerksWithoutDescriptions)
    expect(
      new Set(
        legendsPerkCatalogDataset.perks
          .filter((perk) => perk.placements.length === 0)
          .map((perk) => perk.id),
      ),
    ).toEqual(expectedPerksWithoutPlacements)
  })

  test('hydrates background source search text without storing it in the catalog', () => {
    const runtimePerks = hydrateCatalogPerks(
      legendsPerkCatalogDataset.perks,
      legendsPerkCatalogDataset.backgroundSourceTable,
    )
    const apprenticeSearchResults = filterAndSortPerks(runtimePerks, {
      query: 'Apprentice',
      selectedCategoryNames: [],
      selectedPerkGroupIdsByCategory: {},
    })

    expect(apprenticeSearchResults.map((perk) => perk.perkName)).toContain('Adrenaline')
    expect(
      legendsPerkCatalogDataset.perks.some((perk) => Object.hasOwn(perk, 'backgroundSources')),
    ).toBe(false)
    expect(
      Object.keys(legendsPerkCatalogDataset.backgroundSourceTable.perkSourcesByPerkId).length,
    ).toBeGreaterThan(0)
  })

  test('preserves inherited background rolls and actor-specific starting attributes', () => {
    const variants = legendsBackgroundFitDataset.backgroundFitBackgrounds
    const southern = variants.find((b) =>
      b.sourceFilePath.endsWith('/executioner_southern_background.nut'),
    )!
    const regular = variants.find((b) => b.sourceFilePath.endsWith('/executioner_background.nut'))!
    expect(southern.categories).toEqual(regular.categories)
    expect(
      southern.startingAttributeRanges.find((a) => a.attributeKey === 'Hitpoints'),
    ).toMatchObject({
      minimum: 57,
      maximum: 70,
      actorRanges: { Zombie: [72, 85], Skeleton: [47, 60] },
    })
    expect(
      variants.find((b) => b.sourceFilePath.endsWith('/old_paladin_background.nut'))?.categories
        .Weapon?.minimumPerkGroups,
    ).toBe(9)
  })

  test('only references game icons that exist in the served asset directory', () => {
    const missingIconPaths = collectRequiredGameIconPaths({
      professionCatalog: professions,
      backgroundFitBackgrounds: legendsBackgroundFitDataset.backgroundFitBackgrounds,
      perks: legendsPerkCatalogDataset.perks,
    }).filter((iconPath) => !existsSync(path.join(process.cwd(), 'public', 'game-icons', iconPath)))

    expect(missingIconPaths).toEqual([])
  })

  test('keeps background fit explicit perk group ids unique per background category', () => {
    expect(
      getDuplicateBackgroundFitTreeEntries(legendsBackgroundFitDataset.backgroundFitBackgrounds),
    ).toEqual([])
  })

  test('keeps background detail metadata stable and non-duplicated', () => {
    expect(
      getUnstableBackgroundMetadataEntries(legendsBackgroundFitDataset.backgroundFitBackgrounds),
    ).toEqual([])
    expect(
      getDuplicateCampResourceModifierEntries(legendsBackgroundFitDataset.backgroundFitBackgrounds),
    ).toEqual([])
    expect(
      getMissingBackgroundTraitDescriptionEntries(
        legendsBackgroundFitDataset.backgroundFitBackgrounds,
      ),
    ).toEqual([])
  })
})
