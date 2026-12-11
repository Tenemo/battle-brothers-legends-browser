import { useId, type RefObject } from 'react'
import mustHaveRequirementIconUrl from '../assets/must-have-requirement.svg'
import { joinClassNames } from '../lib/class-names'
import type {
  BuildPlannerGroupedPerkGroup,
  BuildPlannerPerkGroupRequirementOption,
} from '../lib/build-planner'
import {
  usePlannerInteractionActions,
  usePlannerInteractionState,
} from '../lib/planner-interaction-context-values'
import { gameIconImageWidths } from '../lib/game-icon-url'
import {
  formatPickedPerkCountLabel,
  getPerkDisplayIconPath,
  getPerkGroupHoverKey,
  renderGameIcon,
} from '../lib/perk-display'
import type { LegendsPerkRecord } from '../types/legends-perks'
import { BuildPerkGroupTile, type BuildPerkGroupTileOption } from './BuildPerkGroupTile'
import { BuildRequirementIcon, PlannerSectionChevron } from './SharedControls'
import type { BuildPlannerPickedPerk, PlannerPerkGroupSelection } from './build-planner-types'
import sharedStyles from './SharedControls.module.scss'
import styles from './BuildPlanner.module.scss'

const mustHaveLegendTileTitle =
  'This is how must-have perks look in the build. Background fit uses must-have perks for the main build chance.'
const optionalLegendTileTitle =
  'This is how optional perks look in the build. Optional perks stay visible for full-build coverage and are scored separately.'

function getPlannerGroupLabel(perkGroupOptions: BuildPlannerPerkGroupRequirementOption[]): string {
  return [
    ...new Set(perkGroupOptions.map((perkGroupOption) => perkGroupOption.perkGroupLabel)),
  ].join(' / ')
}

function isSelectablePlannerPerkGroupOption(
  perkGroupOption: BuildPlannerPerkGroupRequirementOption,
): boolean {
  return perkGroupOption.categoryName !== 'No perk group'
}

function getPlannerGroupTileOptions(
  perkGroupOptions: BuildPlannerPerkGroupRequirementOption[],
): BuildPerkGroupTileOption[] {
  return perkGroupOptions.map((perkGroupOption) => ({
    categoryName: perkGroupOption.categoryName,
    isSelectable: isSelectablePlannerPerkGroupOption(perkGroupOption),
    perkGroupIconPath: perkGroupOption.perkGroupIconPath,
    perkGroupId: perkGroupOption.perkGroupId,
    perkGroupLabel: perkGroupOption.perkGroupLabel,
  }))
}

function getPrimaryPlannerPerkGroupSelection(
  perk: LegendsPerkRecord,
): PlannerPerkGroupSelection | undefined {
  const primaryPlacement = perk.placements[0]

  return primaryPlacement
    ? {
        categoryName: primaryPlacement.categoryName,
        perkGroupId: primaryPlacement.perkGroupId,
      }
    : undefined
}

function isPlannerPerkGroupOptionEmphasized({
  emphasizedCategoryNames,
  emphasizedPerkGroupKeys,
  perkGroupOption,
}: {
  emphasizedCategoryNames: ReadonlySet<string>
  emphasizedPerkGroupKeys: ReadonlySet<string>
  perkGroupOption: BuildPlannerPerkGroupRequirementOption
}): boolean {
  return (
    emphasizedPerkGroupKeys.has(getPerkGroupHoverKey(perkGroupOption)) ||
    emphasizedCategoryNames.has(perkGroupOption.categoryName)
  )
}

function getHighlightedBuildPerkIdsForEmphasis({
  buildPerkHighlightPerkGroupKeys,
  emphasizedCategoryNames,
  individualPerkGroups,
  sharedPerkGroups,
}: {
  buildPerkHighlightPerkGroupKeys: ReadonlySet<string>
  emphasizedCategoryNames: ReadonlySet<string>
  individualPerkGroups: BuildPlannerGroupedPerkGroup[]
  sharedPerkGroups: BuildPlannerGroupedPerkGroup[]
}): Set<string> {
  const highlightedBuildPerkIds = new Set<string>()

  if (emphasizedCategoryNames.size === 0 && buildPerkHighlightPerkGroupKeys.size === 0) {
    return highlightedBuildPerkIds
  }

  for (const plannerPerkGroup of [...sharedPerkGroups, ...individualPerkGroups]) {
    const isMatchingGroup = plannerPerkGroup.perkGroupOptions.some((perkGroupOption) =>
      isPlannerPerkGroupOptionEmphasized({
        emphasizedCategoryNames,
        emphasizedPerkGroupKeys: buildPerkHighlightPerkGroupKeys,
        perkGroupOption,
      }),
    )

    if (!isMatchingGroup) {
      continue
    }

    for (const perkId of plannerPerkGroup.perkIds) {
      highlightedBuildPerkIds.add(perkId)
    }
  }

  return highlightedBuildPerkIds
}

function PlannerSlotRequirementMustHave() {
  return (
    <span
      aria-label="Must-have perk"
      className={styles.plannerSlotRequirementMustHave}
      data-testid="planner-slot-requirement-must-have"
      role="img"
      title="Must-have perk"
    >
      <img
        alt=""
        aria-hidden="true"
        className={styles.plannerSlotRequirementMustHaveImage}
        data-testid="planner-slot-requirement-must-have-image"
        draggable={false}
        height="64"
        src={mustHaveRequirementIconUrl}
        width="64"
      />
    </span>
  )
}

function PlannerSlotRequirementOptional() {
  return (
    <span
      aria-label="Optional perk"
      className={styles.plannerSlotRequirementOptional}
      data-testid="planner-slot-requirement-optional"
      role="img"
      title="Optional perk"
    >
      <BuildRequirementIcon
        className={styles.plannerSlotRequirementOptionalIcon}
        requirement="optional"
      />
    </span>
  )
}

export function BuildPlannerRequirementLegend() {
  return (
    <div
      role="group"
      aria-label="Picked perk requirement legend"
      className={styles.plannerRequirementLegend}
      data-testid="planner-requirement-legend"
    >
      <div
        className={joinClassNames(styles.plannerSlot, styles.plannerSlotPerk)}
        data-requirement="must-have"
        data-testid="planner-requirement-legend-tile"
        title={mustHaveLegendTileTitle}
      >
        <PlannerSlotRequirementMustHave />
        <div className={styles.plannerSlotPerkInspect}>
          <span className={styles.plannerPickedPerkName} data-testid="planner-picked-perk-name">
            Must-have
          </span>
        </div>
      </div>
      <div
        className={joinClassNames(styles.plannerSlot, styles.plannerSlotPerk)}
        data-requirement="optional"
        data-testid="planner-requirement-legend-tile"
        title={optionalLegendTileTitle}
      >
        <PlannerSlotRequirementOptional />
        <div className={styles.plannerSlotPerkInspect}>
          <span className={styles.plannerPickedPerkName} data-testid="planner-picked-perk-name">
            Optional
          </span>
        </div>
      </div>
    </div>
  )
}

function PlannerSectionToggle({
  buttonId,
  controlledSectionId,
  isExpanded,
  isCollapsedChip = false,
  label,
  onToggle,
}: {
  buttonId: string
  controlledSectionId: string
  isExpanded: boolean
  isCollapsedChip?: boolean
  label: string
  onToggle: () => void
}) {
  const toggleActionLabel = `${isExpanded ? 'Collapse' : 'Expand'} ${label.toLowerCase()}`

  return (
    <button
      aria-controls={controlledSectionId}
      aria-expanded={isExpanded}
      aria-label={toggleActionLabel}
      className={joinClassNames(styles.plannerRowLabel, styles.plannerSectionToggle)}
      data-collapsed-chip={isCollapsedChip}
      data-testid="planner-section-toggle"
      id={buttonId}
      onClick={onToggle}
      title={toggleActionLabel}
      type="button"
    >
      <PlannerSectionChevron className={styles.plannerSectionChevron} isExpanded={isExpanded} />
      <span className={styles.plannerSectionToggleLabel}>{label}</span>
    </button>
  )
}

function renderPlannerGroupCard({
  groupedPerkGroup,
  keyPrefix,
  onInspectPerkGroup,
  onInspectPerk,
}: {
  groupedPerkGroup: BuildPlannerGroupedPerkGroup
  keyPrefix: string
  onInspectPerkGroup: (categoryName: string, perkGroupId: string) => void
  onInspectPerk: (perkId: string, perkGroupSelection?: PlannerPerkGroupSelection) => void
}) {
  const plannerGroupLabel = getPlannerGroupLabel(groupedPerkGroup.perkGroupOptions)
  const plannerGroupCardKey = `${keyPrefix}-${groupedPerkGroup.perkIds.join('::')}::${plannerGroupLabel}`

  return (
    <BuildPerkGroupTile
      groupLabel={plannerGroupLabel}
      groupOptions={getPlannerGroupTileOptions(groupedPerkGroup.perkGroupOptions)}
      key={plannerGroupCardKey}
      metaLabel={formatPickedPerkCountLabel(groupedPerkGroup.perkNames.length)}
      onInspectPerk={onInspectPerk}
      onInspectPerkGroup={onInspectPerkGroup}
      perks={groupedPerkGroup.perkNames.map((perkName, perkIndex) => ({
        iconPath: groupedPerkGroup.perkIconPaths[perkIndex] ?? null,
        perkId: groupedPerkGroup.perkIds[perkIndex] ?? null,
        perkName,
      }))}
    />
  )
}

function renderPlannerGroupCardPlaceholder({
  groupedPerkGroup,
  keyPrefix,
}: {
  groupedPerkGroup: BuildPlannerGroupedPerkGroup
  keyPrefix: string
}) {
  const plannerGroupLabel = getPlannerGroupLabel(groupedPerkGroup.perkGroupOptions)

  return (
    <div
      aria-hidden="true"
      className={joinClassNames(styles.plannerGroupCard, styles.plannerGroupCardPlaceholder)}
      data-planner-item="group-card-placeholder"
      data-placeholder-size={groupedPerkGroup.perkIds.length >= 4 ? 'tall' : 'default'}
      key={`${keyPrefix}-${groupedPerkGroup.perkIds.join('::')}::${plannerGroupLabel}`}
    />
  )
}

export function BuildPlannerBoard({
  activeBuildPerkTooltipIndicatorPerkId,
  clearBuildPerkTooltipPointerPreviewSuppression,
  clearPendingBuildPerkTooltip,
  closeBuildPerkTooltipPreview,
  individualPerkGroups,
  isIndividualPerkGroupsSectionExpanded,
  isSharedPerkGroupsSectionExpanded,
  onInspectPerkGroup,
  onInspectPlannerPerk,
  onRemovePickedPerk,
  onTogglePickedPerkOptional,
  onToggleIndividualPerkGroupsSection,
  onToggleSharedPerkGroupsSection,
  openBuildPerkTooltipPreview,
  pickedPerks,
  plannerBoardRef,
  selectedBuildPlannerPerkId,
  shouldRenderPerkGroupCards,
  sharedPerkGroups,
  suppressBuildPerkTooltipPreviewUntilPointerMove,
}: {
  activeBuildPerkTooltipIndicatorPerkId: string | null
  clearBuildPerkTooltipPointerPreviewSuppression: () => void
  clearPendingBuildPerkTooltip: () => void
  closeBuildPerkTooltipPreview: (perkId: string, relatedTarget?: EventTarget | null) => void
  individualPerkGroups: BuildPlannerGroupedPerkGroup[]
  isIndividualPerkGroupsSectionExpanded: boolean
  isSharedPerkGroupsSectionExpanded: boolean
  onInspectPerkGroup: (categoryName: string, perkGroupId: string) => void
  onInspectPlannerPerk: (perkId: string, perkGroupSelection?: PlannerPerkGroupSelection) => void
  onRemovePickedPerk: (perkId: string) => void
  onTogglePickedPerkOptional: (perkId: string) => void
  onToggleIndividualPerkGroupsSection: () => void
  onToggleSharedPerkGroupsSection: () => void
  openBuildPerkTooltipPreview: (
    perkId: string,
    currentTarget: HTMLElement,
    perkGroupSelection?: PlannerPerkGroupSelection,
  ) => void
  pickedPerks: BuildPlannerPickedPerk[]
  plannerBoardRef: RefObject<HTMLDivElement | null>
  selectedBuildPlannerPerkId: string | null
  shouldRenderPerkGroupCards: boolean
  sharedPerkGroups: BuildPlannerGroupedPerkGroup[]
  suppressBuildPerkTooltipPreviewUntilPointerMove: () => void
}) {
  const {
    buildPerkHighlightPerkGroupKeys,
    emphasizedCategoryNames,
    hoveredBuildPerk,
    hoveredPerkId,
    selectedEmphasisCategoryNames,
    selectedEmphasisPerkGroupKeys,
  } = usePlannerInteractionState()
  const {
    closeBuildPerkHover: onCloseBuildPerkHover,
    closeBuildPerkTooltip: onCloseBuildPerkTooltip,
    openBuildPerkHover: onOpenBuildPerkHover,
  } = usePlannerInteractionActions()
  const hoveredBuildPerkId = hoveredBuildPerk?.id ?? null
  const sharedPerkGroupsToggleId = useId()
  const sharedPerkGroupsSectionId = useId()
  const individualPerkGroupsToggleId = useId()
  const individualPerkGroupsSectionId = useId()
  const hasPickedPerks = pickedPerks.length > 0
  const hasIndividualPerkGroups = individualPerkGroups.length > 0
  const highlightedBuildPerkIdsForEmphasis = getHighlightedBuildPerkIdsForEmphasis({
    buildPerkHighlightPerkGroupKeys,
    emphasizedCategoryNames,
    individualPerkGroups,
    sharedPerkGroups,
  })
  const selectedHighlightedBuildPerkIdsForEmphasis = getHighlightedBuildPerkIdsForEmphasis({
    buildPerkHighlightPerkGroupKeys: selectedEmphasisPerkGroupKeys,
    emphasizedCategoryNames: selectedEmphasisCategoryNames,
    individualPerkGroups,
    sharedPerkGroups,
  })
  const shouldShowSharedCollapsedToggleWithPerks = !isSharedPerkGroupsSectionExpanded
  const shouldShowIndividualCollapsedToggleWithPerks =
    !isSharedPerkGroupsSectionExpanded && !isIndividualPerkGroupsSectionExpanded
  const shouldShowIndividualCollapsedToggleWithShared =
    isSharedPerkGroupsSectionExpanded && !isIndividualPerkGroupsSectionExpanded

  return (
    <div
      className={joinClassNames(styles.plannerBoard, 'app-scrollbar')}
      data-planner-board="true"
      data-planner-blank-space=""
      data-scroll-container="true"
      data-testid="planner-board"
      onScrollCapture={() => {
        clearPendingBuildPerkTooltip()
        onCloseBuildPerkTooltip()
      }}
      ref={plannerBoardRef}
    >
      <div className={styles.plannerRow} data-planner-blank-space="" data-testid="planner-row">
        <div
          className={styles.plannerRowLabelStack}
          data-planner-blank-space=""
          data-has-collapsed-section={
            shouldShowSharedCollapsedToggleWithPerks || shouldShowIndividualCollapsedToggleWithPerks
          }
        >
          <span className={styles.plannerRowLabel}>Perks</span>
          {shouldShowSharedCollapsedToggleWithPerks ? (
            <PlannerSectionToggle
              buttonId={sharedPerkGroupsToggleId}
              controlledSectionId={sharedPerkGroupsSectionId}
              isCollapsedChip
              isExpanded={isSharedPerkGroupsSectionExpanded}
              label="Perk groups for 2+ perks"
              onToggle={onToggleSharedPerkGroupsSection}
            />
          ) : null}
          {shouldShowIndividualCollapsedToggleWithPerks ? (
            <PlannerSectionToggle
              buttonId={individualPerkGroupsToggleId}
              controlledSectionId={individualPerkGroupsSectionId}
              isCollapsedChip
              isExpanded={isIndividualPerkGroupsSectionExpanded}
              label="Perk groups for individual perks"
              onToggle={onToggleIndividualPerkGroupsSection}
            />
          ) : null}
        </div>
        <div className={styles.plannerTrackScroll} data-planner-blank-space="">
          <div
            className={joinClassNames(styles.plannerTrack, styles.plannerTrackPerks)}
            data-planner-collection="picked-perks"
            data-planner-blank-space=""
            data-testid="build-perks-bar"
          >
            {hasPickedPerks ? (
              pickedPerks.map((pickedPerk) => {
                const primaryPerkGroupSelection = getPrimaryPlannerPerkGroupSelection(pickedPerk)
                const isHighlighted =
                  hoveredPerkId === pickedPerk.id ||
                  highlightedBuildPerkIdsForEmphasis.has(pickedPerk.id)
                const isSelectedHighlighted =
                  selectedBuildPlannerPerkId === pickedPerk.id ||
                  selectedHighlightedBuildPerkIdsForEmphasis.has(pickedPerk.id)
                const isTooltipIndicatorActive =
                  activeBuildPerkTooltipIndicatorPerkId === pickedPerk.id

                return (
                  <div
                    className={joinClassNames(styles.plannerSlot, styles.plannerSlotPerk)}
                    data-highlighted={isHighlighted}
                    data-planner-item="picked-perk"
                    data-requirement={pickedPerk.isOptional ? 'optional' : 'must-have'}
                    data-selected={isSelectedHighlighted}
                    data-testid="planner-slot-perk"
                    data-tooltip-pending={isTooltipIndicatorActive}
                    key={pickedPerk.id}
                    onBlurCapture={(event) => {
                      if (
                        event.relatedTarget instanceof Node &&
                        event.currentTarget.contains(event.relatedTarget)
                      ) {
                        return
                      }

                      closeBuildPerkTooltipPreview(pickedPerk.id)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        clearPendingBuildPerkTooltip()
                        onCloseBuildPerkTooltip()
                      }
                    }}
                    onMouseEnter={(event) =>
                      openBuildPerkTooltipPreview(
                        pickedPerk.id,
                        event.currentTarget,
                        primaryPerkGroupSelection,
                      )
                    }
                    onMouseLeave={(event) =>
                      closeBuildPerkTooltipPreview(pickedPerk.id, event.relatedTarget)
                    }
                    onMouseMove={(event) => {
                      clearBuildPerkTooltipPointerPreviewSuppression()

                      if (
                        hoveredBuildPerkId === pickedPerk.id ||
                        activeBuildPerkTooltipIndicatorPerkId === pickedPerk.id
                      ) {
                        return
                      }

                      openBuildPerkTooltipPreview(
                        pickedPerk.id,
                        event.currentTarget,
                        primaryPerkGroupSelection,
                      )
                    }}
                  >
                    {!pickedPerk.isOptional ? <PlannerSlotRequirementMustHave /> : null}
                    {pickedPerk.isOptional ? <PlannerSlotRequirementOptional /> : null}
                    <button
                      aria-label={`${pickedPerk.perkName}, view from build planner`}
                      className={styles.plannerSlotPerkInspect}
                      onClick={() => {
                        clearPendingBuildPerkTooltip()
                        onCloseBuildPerkTooltip()
                        onInspectPlannerPerk(pickedPerk.id)
                      }}
                      onFocus={() => onOpenBuildPerkHover(pickedPerk.id, primaryPerkGroupSelection)}
                      type="button"
                    >
                      {renderGameIcon({
                        className: joinClassNames(sharedStyles.perkIcon, sharedStyles.perkIconTiny),
                        imageWidth: gameIconImageWidths.picked,
                        iconPath: getPerkDisplayIconPath(pickedPerk),
                        label: `${pickedPerk.perkName} build icon`,
                        testId: 'planner-picked-perk-icon',
                      })}
                      <strong
                        className={styles.plannerPickedPerkName}
                        data-testid="planner-picked-perk-name"
                      >
                        {pickedPerk.perkName}
                      </strong>
                    </button>
                    <div
                      className={styles.plannerSlotActionPanel}
                      data-testid="planner-slot-action-panel"
                    >
                      <button
                        aria-label={
                          pickedPerk.isOptional
                            ? `Mark ${pickedPerk.perkName} as must-have`
                            : `Mark ${pickedPerk.perkName} as optional`
                        }
                        className={joinClassNames(
                          styles.plannerSlotOverlayButton,
                          styles.plannerSlotOptionalButton,
                        )}
                        data-testid="planner-slot-optional-button"
                        onClick={() => {
                          suppressBuildPerkTooltipPreviewUntilPointerMove()
                          onCloseBuildPerkTooltip()
                          onCloseBuildPerkHover(pickedPerk.id)
                          onTogglePickedPerkOptional(pickedPerk.id)
                        }}
                        title={
                          pickedPerk.isOptional
                            ? `Mark ${pickedPerk.perkName} as must-have`
                            : `Mark ${pickedPerk.perkName} as optional`
                        }
                        type="button"
                      >
                        <BuildRequirementIcon
                          className={styles.plannerSlotActionIcon}
                          requirement={pickedPerk.isOptional ? 'must-have' : 'optional'}
                        />
                      </button>
                      <button
                        aria-label={`Remove ${pickedPerk.perkName} from build`}
                        className={joinClassNames(
                          styles.plannerSlotOverlayButton,
                          styles.plannerSlotRemoveButton,
                        )}
                        data-testid="planner-slot-remove-button"
                        onClick={() => {
                          clearPendingBuildPerkTooltip()
                          onCloseBuildPerkTooltip()
                          onCloseBuildPerkHover(pickedPerk.id)
                          onRemovePickedPerk(pickedPerk.id)
                        }}
                        title={`Remove ${pickedPerk.perkName} from build`}
                        type="button"
                      >
                        <span aria-hidden="true" className={sharedStyles.searchClearIcon} />
                      </button>
                    </div>
                  </div>
                )
              })
            ) : (
              <div
                className={joinClassNames(styles.plannerSlot, styles.plannerSlotPlaceholder)}
                data-planner-blank-space=""
                data-placeholder="true"
              >
                <div className={styles.plannerSlotCopy}>
                  <strong className={styles.plannerSlotName}>Pick a perk to start</strong>
                  <p className={styles.plannerSlotMeta} data-testid="planner-slot-meta">
                    Use the must-have/optional control in the detail panel or the search results
                    list.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isSharedPerkGroupsSectionExpanded ? (
        <div className={styles.plannerRow} data-planner-blank-space="" data-testid="planner-row">
          <div
            className={styles.plannerRowLabelStack}
            data-planner-blank-space=""
            data-has-collapsed-section={shouldShowIndividualCollapsedToggleWithShared}
          >
            <PlannerSectionToggle
              buttonId={sharedPerkGroupsToggleId}
              controlledSectionId={sharedPerkGroupsSectionId}
              isExpanded={isSharedPerkGroupsSectionExpanded}
              label="Perk groups for 2+ perks"
              onToggle={onToggleSharedPerkGroupsSection}
            />
            {shouldShowIndividualCollapsedToggleWithShared ? (
              <PlannerSectionToggle
                buttonId={individualPerkGroupsToggleId}
                controlledSectionId={individualPerkGroupsSectionId}
                isCollapsedChip
                isExpanded={isIndividualPerkGroupsSectionExpanded}
                label="Perk groups for individual perks"
                onToggle={onToggleIndividualPerkGroupsSection}
              />
            ) : null}
          </div>
          <div
            aria-label="Perk groups for 2+ perks"
            className={styles.plannerSection}
            data-planner-blank-space=""
            data-testid="build-shared-groups-list"
            id={sharedPerkGroupsSectionId}
            role="region"
          >
            {sharedPerkGroups.length > 0 ? (
              <div
                className={styles.plannerGroupList}
                data-planner-blank-space=""
                data-planner-collection="shared-groups"
              >
                {sharedPerkGroups.map((sharedPerkGroup) =>
                  shouldRenderPerkGroupCards
                    ? renderPlannerGroupCard({
                        groupedPerkGroup: sharedPerkGroup,
                        keyPrefix: 'shared',
                        onInspectPerkGroup,
                        onInspectPerk: onInspectPlannerPerk,
                      })
                    : renderPlannerGroupCardPlaceholder({
                        groupedPerkGroup: sharedPerkGroup,
                        keyPrefix: 'shared',
                      }),
                )}
              </div>
            ) : (
              <div className={styles.plannerSectionPlaceholder} data-planner-blank-space="">
                <strong className={styles.plannerSlotName}>
                  Perk groups covering 2 or more picked perks will appear here
                </strong>
                <p className={styles.plannerSlotMeta} data-testid="planner-slot-meta">
                  When multiple picked perks share a perk group, it will show up here with every
                  covered perk listed on the card.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={styles.plannerSection}
          data-planner-blank-space=""
          data-testid="build-shared-groups-list"
          hidden
          id={sharedPerkGroupsSectionId}
        />
      )}

      {isIndividualPerkGroupsSectionExpanded ? (
        <div className={styles.plannerRow} data-planner-blank-space="" data-testid="planner-row">
          <div className={styles.plannerRowLabelStack} data-planner-blank-space="">
            <PlannerSectionToggle
              buttonId={individualPerkGroupsToggleId}
              controlledSectionId={individualPerkGroupsSectionId}
              isExpanded={isIndividualPerkGroupsSectionExpanded}
              label="Perk groups for individual perks"
              onToggle={onToggleIndividualPerkGroupsSection}
            />
          </div>
          <div
            aria-label="Perk groups for individual perks"
            className={styles.plannerSection}
            data-planner-blank-space=""
            data-testid="build-individual-groups-list"
            id={individualPerkGroupsSectionId}
            role="region"
          >
            {hasPickedPerks ? (
              hasIndividualPerkGroups ? (
                <div
                  className={styles.plannerGroupList}
                  data-planner-blank-space=""
                  data-planner-collection="individual-groups"
                >
                  {individualPerkGroups.map((individualPerkGroup) =>
                    shouldRenderPerkGroupCards
                      ? renderPlannerGroupCard({
                          groupedPerkGroup: individualPerkGroup,
                          keyPrefix: 'individual',
                          onInspectPerkGroup,
                          onInspectPerk: onInspectPlannerPerk,
                        })
                      : renderPlannerGroupCardPlaceholder({
                          groupedPerkGroup: individualPerkGroup,
                          keyPrefix: 'individual',
                        }),
                  )}
                </div>
              ) : (
                <div className={styles.plannerSectionPlaceholder} data-planner-blank-space="">
                  <strong className={styles.plannerSlotName}>
                    This build has no individual-only perk groups
                  </strong>
                  <p className={styles.plannerSlotMeta} data-testid="planner-slot-meta">
                    Every available perk group for the current build already covers two or more
                    picked perks.
                  </p>
                </div>
              )
            ) : (
              <div className={styles.plannerSectionPlaceholder} data-planner-blank-space="">
                <strong className={styles.plannerSlotName}>
                  Individual perk groups will appear here
                </strong>
                <p className={styles.plannerSlotMeta} data-testid="planner-slot-meta">
                  Perk groups that only match one picked perk are merged by perk and shown here.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={styles.plannerSection}
          data-planner-blank-space=""
          data-testid="build-individual-groups-list"
          hidden
          id={individualPerkGroupsSectionId}
        />
      )}
    </div>
  )
}
