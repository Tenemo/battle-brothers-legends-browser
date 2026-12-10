type LegendsSourceFile = {
  path: string
  role: string
}

export type LegendsDynamicBackgroundCategoryName =
  'Weapon' | 'Defense' | 'Traits' | 'Enemy' | 'Class' | 'Profession' | 'Magic'

export type LegendsPerkPlacement = {
  categoryName: string
  tier: number | null
  perkGroupIconPath: string | null
  perkGroupId: string
  perkGroupName: string
}

export type LegendsFavouredEnemyTarget = {
  entityConstName: string
  entityName: string
  killsPerPercentBonus: number | null
}

export type LegendsPerkBackgroundSource = {
  backgroundName: string
  perkGroupId: string
  perkGroupName: string
  probability: number
}

export type LegendsPerkScenarioSource = {
  candidatePerkNames: string[]
  grantType: 'direct' | 'random-pool'
  scenarioId: string
  scenarioName: string
  sourceMethodName: string
}

export type LegendsPerkRecord = {
  backgroundSources: LegendsPerkBackgroundSource[]
  descriptionParagraphs: string[]
  favouredEnemyTargets?: LegendsFavouredEnemyTarget[]
  categoryNames: string[]
  iconPath: string | null
  id: string
  perkConstName?: string
  perkName: string
  placements: LegendsPerkPlacement[]
  primaryCategoryName: string
  scenarioSources: LegendsPerkScenarioSource[]
  searchText: string
}

export type LegendsPerkUrlRecord = Pick<LegendsPerkRecord, 'id' | 'perkName'>

type LegendsPerkCatalogBackgroundSourceEntry = number[]

export type LegendsPerkCatalogBackgroundSourceTable = {
  backgroundNames: string[]
  perkGroupIds: string[]
  perkSourcesByPerkId: Record<string, LegendsPerkCatalogBackgroundSourceEntry[]>
  probabilities: number[]
}

export type LegendsPerkCatalogRecord = Omit<
  LegendsPerkRecord,
  'backgroundSources' | 'perkConstName' | 'searchText'
>

export type LegendsBackgroundFitPerkRecord = Pick<
  LegendsPerkRecord,
  'id' | 'iconPath' | 'perkName' | 'placements'
>

export type LegendsBuildSharePreviewPerkRecord = LegendsBackgroundFitPerkRecord

export type LegendsBackgroundFitCategoryDefinition = {
  chance: number | null
  minimumPerkGroups: number | null
  perkGroupIds: string[]
}

export type LegendsBackgroundCampResourceModifierGroup = 'capacity' | 'skill' | 'terrain'

type LegendsBackgroundCampResourceModifierValueKind = 'flat' | 'percent'

export type LegendsBackgroundCampResourceModifier = {
  group: LegendsBackgroundCampResourceModifierGroup
  label: string
  modifierKey: string
  value: number
  valueKind: LegendsBackgroundCampResourceModifierValueKind
}

export type LegendsBackgroundStartingAttributeKey =
  | 'Bravery'
  | 'Hitpoints'
  | 'Initiative'
  | 'MeleeDefense'
  | 'MeleeSkill'
  | 'RangedDefense'
  | 'RangedSkill'
  | 'Stamina'

export type LegendsBackgroundStartingAttributeRange = {
  actorRanges?: Record<string, number[]>
  attributeKey: LegendsBackgroundStartingAttributeKey
  attributeName: string
  iconPath: string
  maximum: number
  minimum: number
  modifierMaximum: number
  modifierMinimum: number
}

export type LegendsBackgroundTrait = {
  description: string | null
  iconPath: string | null
  traitName: string
}

export type LegendsBackgroundVeteranPerkLevelIntervalContext = {
  interval: number
  kind: 'native' | 'origin'
  label: string
  scenarioId?: string
  scenarioName?: string
  sourceFilePath?: string
}

export type LegendsBackgroundAccessContextKind = 'event' | 'origin'

export type LegendsBackgroundAccessContext = {
  kind: LegendsBackgroundAccessContextKind
  label: string
  sourceFilePath: string
}

export type LegendsBackgroundFitBackgroundDefinition = {
  backgroundAccessContexts: LegendsBackgroundAccessContext[]
  backgroundId: string
  backgroundName: string
  backgroundTypeNames: string[]
  categories: Partial<
    Record<LegendsDynamicBackgroundCategoryName, LegendsBackgroundFitCategoryDefinition>
  >
  campResourceModifiers: LegendsBackgroundCampResourceModifier[]
  dailyCost: number | null
  excludedTalentAttributeNames: string[]
  excludedTraits: LegendsBackgroundTrait[]
  excludedTraitNames: string[]
  guaranteedTraits: LegendsBackgroundTrait[]
  guaranteedTraitNames: string[]
  hasRegularRecruitment: boolean
  iconPath: string | null
  sourceFilePath: string
  startingAttributeRanges: LegendsBackgroundStartingAttributeRange[]
  veteranPerkLevelInterval: number
  veteranPerkLevelIntervalContexts: LegendsBackgroundVeteranPerkLevelIntervalContext[]
  veteranPerkLevelIntervals: number[]
}

export type LegendsBackgroundFitClassWeaponDependency = {
  classPerkGroupId: string
  weaponPerkGroupId: string
}

type LegendsBackgroundFitRules = {
  classWeaponDependencies: LegendsBackgroundFitClassWeaponDependency[]
}

type ProfessionLink = { from: string; to: string }
type ProfessionBackground = {
  key: string
  name: string
  known: string[]
  roots: string[]
  special: string[]
  hidden: string[]
  unlocks: ProfessionLink[]
  favouredEnemyChance: number
}
export type ProfessionCatalog = {
  professions: { key: string; name: string; iconPath: string; description: string }[]
  backgrounds: ProfessionBackground[]
  roots: string[]
  extraRoots: string[]
  randomRoots: number | null
  favouredEnemies: string[]
  unlocks: ProfessionLink[]
  passiveMultiplier: number
  scholarMultiplier: number
  scholarPointLevel: number
  levels: number[]
}

export type LegendsPerksDataset = {
  professionCatalog?: ProfessionCatalog
  backgroundFitBackgrounds: LegendsBackgroundFitBackgroundDefinition[]
  backgroundFitRules: LegendsBackgroundFitRules
  generatedAt: string
  perkCount: number
  perks: LegendsPerkRecord[]
  referenceRoot: string
  referenceVersion: string
  sourceFiles: LegendsSourceFile[]
  perkGroupCount: number
}

export type LegendsPerkCatalogDataset = {
  backgroundSourceTable: LegendsPerkCatalogBackgroundSourceTable
  perks: LegendsPerkCatalogRecord[]
  referenceVersion: string
}

export type LegendsBackgroundFitDataset = Pick<
  LegendsPerksDataset,
  'backgroundFitBackgrounds' | 'backgroundFitRules' | 'referenceVersion'
> & {
  perks: LegendsBuildSharePreviewPerkRecord[]
}

export type LegendsPlannerMetadataDataset = {
  availableBackgroundVeteranPerkLevelIntervals: number[]
  backgroundUrlOptions: Array<
    Pick<LegendsBackgroundFitBackgroundDefinition, 'backgroundId' | 'sourceFilePath'>
  >
  referenceVersion: string
}
