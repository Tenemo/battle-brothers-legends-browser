type LegacyPerkUrlAlias = Readonly<{
  perkIdentifier: string
  urlLabel: string
}>

const legacyPerkUrlAliases: readonly LegacyPerkUrlAlias[] = [
  {
    perkIdentifier: 'perk.legend_double_strike',
    urlLabel: 'Double Strike',
  },
  {
    perkIdentifier: 'perk.legend_daze',
    urlLabel: 'Daze--perk.legend_daze',
  },
  {
    perkIdentifier: 'perk.legend_magic_daze',
    urlLabel: 'Daze--perk.legend_magic_daze',
  },
]

export function addLegacyPerkUrlAliases({
  availablePerkIdentifiers,
  normalizeLookupValue,
  perkIdentifierByLookupValue,
}: {
  availablePerkIdentifiers: ReadonlySet<string>
  normalizeLookupValue: (value: string) => string
  perkIdentifierByLookupValue: Map<string, string>
}): void {
  for (const [label, id] of [
    ...Object.entries(migratedPerkIds),
    ...Object.entries(migratedPerkLabels),
  ]) {
    if (
      availablePerkIdentifiers.has(id) &&
      !perkIdentifierByLookupValue.has(normalizeLookupValue(label))
    )
      perkIdentifierByLookupValue.set(normalizeLookupValue(label), id)
  }
  for (const legacyPerkUrlAlias of legacyPerkUrlAliases) {
    if (!availablePerkIdentifiers.has(legacyPerkUrlAlias.perkIdentifier)) {
      continue
    }

    const normalizedLegacyUrlLabel = normalizeLookupValue(legacyPerkUrlAlias.urlLabel)

    if (!perkIdentifierByLookupValue.has(normalizedLegacyUrlLabel)) {
      perkIdentifierByLookupValue.set(normalizedLegacyUrlLabel, legacyPerkUrlAlias.perkIdentifier)
    }
  }
}

const migratedPerkIds: Record<string, string> = {
  'perk.legend_mastery_poison': 'perk.legend_poisoner',
  'perk.legend_push': 'perk.legend_manipulative',
  'perk.legend_specialist_shield_skill': 'perk.legend_mastery_shields',
  'perk.legend_magic_chain_lightning': 'perk.legend_chain_lightning',
  'perk.legend_vala_chanting_mastery': 'perk.legend_vala_chant_mastery',
  'perk.legend_deathtouch': 'perk.legend_death_touch',
  'perk.legend_specialist_cult_hood': 'perk.legend_dedication',
  'perk.legend_doghandling': 'perk.legend_dog_handling',
  'perk.legend_dogwhisperer': 'perk.legend_dog_whisperer',
  'perk.legend_entice': 'perk.legend_manipulative',
  'perk.legend_spawn_zombie_med': 'perk.legend_fashion_body',
  'perk.legend_double_strike': 'perk.legend_flux',
  'perk.legend_holyflame': 'perk.legend_holy_flame',
  'perk.legend_insects': 'perk.legend_insect_swarm',
  'perk.legend_levitation': 'perk.legend_levitate',
  'perk.legend_magic_levitate': 'perk.legend_levitate',
  'perk.legend_magic_missile_mastery': 'perk.legend_mastery_magic_missile',
  'perk.legend_mastery_staves': 'perk.legend_mastery_magic_staff',
  'perk.legend_spawn_zombie_low': 'perk.legend_mold_carrion',
  'perk.legend_ubernimble': 'perk.legend_unburdened',
  'perk.legend_packleader': 'perk.legend_pack_leader',
  'perk.legend_specialist_cult_armor': 'perk.legend_penance',
  'perk.legend_prayer_of_life': 'perk.legend_prayer_of_hope',
  'perk.legend_specialist_knife_prisoner': 'perk.legend_specialist_prisoner',
  'perk.legend_kick': 'perk.legend_pugilist',
  'perk.legend_spawn_zombie_high': 'perk.legend_remake_man',
  'perk.shield_bash_legend': 'perk.shield_bash',
  'perk.legend_siphon': 'perk.legend_draining_touch',
  'perk.legend_magic_sleep': 'perk.legend_slumber',
  'perk.legend_specialist_spearwall': 'perk.legend_spearwaller',
  'perk.legend_mastery_staff_stun': 'perk.legend_staff_spins',
  'perk.legend_specialist_selfdefense': 'perk.legend_deflection',
  'perk.legend_stun': 'perk.legend_paralyze',
  'perk.legend_daze': 'perk.legend_cacophony',
  'perk.legend_magic_daze': 'perk.legend_stupefy',
  'perk.legend_summon_cat': 'perk.legend_summon_familiar',
}
const migratedPerkLabels: Record<string, string> = {
  'Poison Mastery': 'perk.legend_poisoner',
  Revolt: 'perk.legend_manipulative',
  'Axe Mastery': 'perk.mastery.axe',
  'Bags And Belts': 'perk.bags_and_belts',
  'Bear Taming': 'perk.legend_summon_bear',
  'Born With a Board': 'perk.legend_mastery_shields',
  'Bow Mastery': 'perk.mastery.bow',
  'Chain Lightning--perk.legend_chain_lightning': 'perk.legend_chain_lightning',
  'Chain Lightning--perk.legend_magic_chain_lightning': 'perk.legend_chain_lightning',
  'Cheer On': 'perk.legend_cheer_on',
  'Cleaver Mastery': 'perk.mastery.cleaver',
  'Crossbow Mastery': 'perk.mastery.crossbow',
  'Dagger Mastery': 'perk.mastery.dagger',
  Entice: 'perk.legend_manipulative',
  'Flail Mastery': 'perk.mastery.flail',
  'Hammer Mastery': 'perk.mastery.hammer',
  'Hold the line': 'perk.legend_hold_the_line',
  'Levitate--perk.legend_levitation': 'perk.legend_levitate',
  'Levitate--perk.legend_magic_levitate': 'perk.legend_levitate',
  'Mace Mastery': 'perk.mastery.mace',
  'Mind over Body': 'perk.legend_mind_over_body',
  Nudist: 'perk.legend_unburdened',
  Peaceable: 'perk.legend_peaceful',
  'Polearm Mastery': 'perk.mastery.polearm',
  'Pummel into Submission': 'perk.legend_pummel_into_submission',
  'Push The Advantage': 'perk.legend_push_the_advantage',
  'Raise the Dead': 'perk.legend_raise_undead',
  'Rally The Troops': 'perk.rally_the_troops',
  Siphon: 'perk.legend_draining_touch',
  'Sleep--perk.legend_magic_sleep': 'perk.legend_slumber',
  'Spear Mastery': 'perk.mastery.spear',
  'Stick Fighting': 'perk.legend_deflection',
  Stun: 'perk.legend_paralyze',
  'Stupefy--perk.legend_daze': 'perk.legend_cacophony',
  'Stupefy--perk.legend_magic_daze': 'perk.legend_stupefy',
  'Sword Mastery': 'perk.mastery.sword',
  'The Patient Hunter': 'perk.legend_patient_hunter',
  'Throwing Mastery': 'perk.mastery.throwing',
  Underdog: 'perk.underdog',
  'Double Strike': 'perk.legend_flux',
  'Daze--perk.legend_daze': 'perk.legend_cacophony',
  'Daze--perk.legend_magic_daze': 'perk.legend_stupefy',
}
export function migratePerkId(id: string): string {
  return migratedPerkIds[id] ?? id
}
