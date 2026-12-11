import type { CategoryPerkGroupOption } from '../lib/category-filter-model'
import type { CategoryFilterMode } from '../lib/category-filter-state'
import { getPerkGroupHoverKey, renderHighlightedText } from '../lib/perk-display'
import { joinClassNames } from '../lib/class-names'
import {
  usePlannerInteractionActions,
  usePlannerInteractionState,
} from '../lib/planner-interaction-context-values'
import { isAncientScrollLearnablePerkGroupId } from '../lib/origin-and-ancient-scroll-perk-groups'
import { AncientScrollPerkGroupMarker } from './PerkGroupIcon'
import { BuildRequirementIcon, CategoryChevron, CategorySidebarRailChevron } from './SharedControls'
import sharedStyles from './SharedControls.module.scss'
import styles from './CategorySidebar.module.scss'

function formatPerkCount(count = 0) {
  return count + ' ' + (count === 1 ? 'perk' : 'perks')
}

type PickedPerkRequirementCounts = {
  mustHave: number
  optional: number
}

type CategorySidebarProps = {
  allPerkCount: number
  displayedCategoryNames: string[]
  displayedPerkGroupOptionsByCategory: Map<string, CategoryPerkGroupOption[]>
  expandedCategoryNames: string[]
  categoryCounts: Map<string, number>
  categoryFilterMode: CategoryFilterMode
  isExpanded: boolean
  onCategoryExpandToggle: (categoryName: string) => void
  onCategoryToggle: (categoryName: string) => void
  onClearCategorySelection: () => void
  onResetCategoryPerkGroups: (categoryName: string) => void
  onPerkGroupSelect: (categoryName: string, perkGroupId: string) => void
  onSelectAllCategories: () => void
  onToggleExpanded: () => void
  pickedPerkRequirementCountsByCategory: Map<string, PickedPerkRequirementCounts>
  pickedPerkRequirementCountsByPerkGroup: Map<string, PickedPerkRequirementCounts>
  query: string
  selectedCategoryNames: string[]
  selectedPerkGroupIdsByCategory: Record<string, string[]>
}

function renderPickedRequirementIcons(keyPrefix: string, counts: PickedPerkRequirementCounts) {
  if (counts.mustHave <= 0 && counts.optional <= 0) {
    return null
  }

  return (
    <span aria-hidden="true" className={styles.categoryChipPickedRequirementIcons}>
      {Array.from({ length: counts.mustHave }, (_unusedValue, pickedPerkIndex) => (
        <BuildRequirementIcon
          className={styles.categoryChipPickedRequirementIcon}
          key={`${keyPrefix}-must-have-${pickedPerkIndex}`}
          requirement="must-have"
          testId="category-picked-requirement-icon"
        />
      ))}
      {Array.from({ length: counts.optional }, (_unusedValue, pickedPerkIndex) => (
        <BuildRequirementIcon
          className={styles.categoryChipPickedRequirementIcon}
          key={`${keyPrefix}-optional-${pickedPerkIndex}`}
          requirement="optional"
          testId="category-picked-requirement-icon"
        />
      ))}
    </span>
  )
}

export function CategorySidebar({
  allPerkCount,
  displayedCategoryNames,
  displayedPerkGroupOptionsByCategory,
  expandedCategoryNames,
  categoryCounts,
  categoryFilterMode,
  isExpanded,
  onCategoryExpandToggle,
  onCategoryToggle,
  onClearCategorySelection,
  onResetCategoryPerkGroups,
  onPerkGroupSelect,
  onSelectAllCategories,
  onToggleExpanded,
  pickedPerkRequirementCountsByCategory,
  pickedPerkRequirementCountsByPerkGroup,
  query,
  selectedCategoryNames,
  selectedPerkGroupIdsByCategory,
}: CategorySidebarProps) {
  const {
    emphasizedCategoryNames,
    emphasizedPerkGroupKeys,
    hoveredPerkGroupKey,
    hoveredPerkPlacementCategoryNames,
    hoveredPerkPlacementPerkGroupKeys,
  } = usePlannerInteractionState()
  const {
    closeCategoryHover: onCloseCategoryHover,
    closePerkGroupHover: onClosePerkGroupHover,
    openCategoryHover: onOpenCategoryHover,
    openPerkGroupHover: onOpenPerkGroupHover,
  } = usePlannerInteractionActions()
  const hasActiveCategoryFilter =
    categoryFilterMode !== 'none' ||
    Object.values(selectedPerkGroupIdsByCategory).some(
      (selectedPerkGroupIds) => selectedPerkGroupIds.length > 0,
    )

  return (
    <aside
      aria-label="Perk categories"
      className={styles.sidebar}
      data-planner-blank-space=""
      data-expanded={isExpanded}
      data-testid="category-sidebar"
    >
      <button
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} category filters`}
        className={styles.categorySidebarRailButton}
        onClick={onToggleExpanded}
        type="button"
      >
        <span aria-hidden="true" className={styles.categorySidebarRailButtonIcon}>
          <CategorySidebarRailChevron
            className={styles.categorySidebarRailChevron}
            isExpanded={isExpanded}
          />
        </span>
        <span aria-hidden="true" className={styles.categorySidebarRailButtonLabel}>
          Category filters
        </span>
      </button>

      <div
        aria-hidden={!isExpanded}
        className={joinClassNames(styles.sidebarBody, 'app-scrollbar')}
        data-planner-blank-space=""
        data-scroll-container="true"
        data-testid="category-sidebar-body"
        inert={isExpanded ? undefined : true}
      >
        <div className={styles.panelHeading}>
          <h2>Categories</h2>
          {hasActiveCategoryFilter ? (
            <button
              aria-label="Clear category selection"
              className={joinClassNames(sharedStyles.searchClearButton, styles.categoryClearButton)}
              onClick={onClearCategorySelection}
              type="button"
            >
              <span aria-hidden="true" className={sharedStyles.searchClearIcon} />
            </button>
          ) : null}
        </div>
        <button
          aria-label={`Show all categories ${formatPerkCount(allPerkCount)}`}
          aria-pressed={categoryFilterMode === 'all'}
          className={styles.categoryChip}
          onClick={onSelectAllCategories}
          type="button"
        >
          <span className={styles.categoryChipStart}>
            <span className={styles.categoryLabel}>All categories</span>
          </span>
          <span> {allPerkCount}</span>
        </button>
        {displayedCategoryNames.map((availableCategoryName) => {
          const activePerkGroupOptions =
            displayedPerkGroupOptionsByCategory.get(availableCategoryName) ?? []
          const isCategoryExpanded = expandedCategoryNames.includes(availableCategoryName)
          const isActive = selectedCategoryNames.includes(availableCategoryName)
          const pickedPerkRequirementCountInCategory = pickedPerkRequirementCountsByCategory.get(
            availableCategoryName,
          ) ?? { mustHave: 0, optional: 0 }
          const selectedPerkGroupIds = selectedPerkGroupIdsByCategory[availableCategoryName] ?? []
          const isAllPerkGroupsSelectionActive = isActive && selectedPerkGroupIds.length === 0
          const isHoveredCategory =
            hoveredPerkGroupKey?.startsWith(`${availableCategoryName}::`) ?? false
          const isHoveredPerkPlacementCategory =
            hoveredPerkPlacementCategoryNames.has(availableCategoryName)
          const shouldHighlightCategory =
            emphasizedCategoryNames.has(availableCategoryName) ||
            isHoveredPerkPlacementCategory ||
            isHoveredCategory
          return (
            <div
              className={styles.categoryCard}
              data-active={isCategoryExpanded}
              key={availableCategoryName}
            >
              <div
                className={styles.categoryChipFrame}
                data-highlighted={shouldHighlightCategory}
                data-selected={isActive}
                onBlurCapture={(event) => {
                  if (
                    event.relatedTarget instanceof Node &&
                    event.currentTarget.contains(event.relatedTarget)
                  ) {
                    return
                  }

                  onCloseCategoryHover(availableCategoryName)
                }}
                onMouseLeave={(event) => {
                  const activeElement = event.currentTarget.ownerDocument.activeElement

                  if (
                    activeElement instanceof Node &&
                    event.currentTarget.contains(activeElement)
                  ) {
                    return
                  }

                  onCloseCategoryHover(availableCategoryName)
                }}
              >
                <button
                  aria-expanded={isCategoryExpanded}
                  aria-label={`${isCategoryExpanded ? 'Collapse' : 'Expand'} category ${availableCategoryName}`}
                  className={styles.categoryDisclosureButton}
                  onClick={() => onCategoryExpandToggle(availableCategoryName)}
                  onFocus={() => onCloseCategoryHover(availableCategoryName)}
                  onMouseEnter={() => onCloseCategoryHover(availableCategoryName)}
                  type="button"
                >
                  <CategoryChevron
                    className={styles.categoryChevron}
                    isExpanded={isCategoryExpanded}
                  />
                </button>
                <button
                  aria-label={`${isActive ? 'Disable' : 'Enable'} category ${availableCategoryName} ${formatPerkCount(categoryCounts.get(availableCategoryName))}`}
                  aria-pressed={isActive}
                  className={styles.categorySelectButton}
                  data-highlighted={shouldHighlightCategory}
                  onClick={() => onCategoryToggle(availableCategoryName)}
                  onFocus={() => onOpenCategoryHover(availableCategoryName)}
                  onMouseEnter={() => onOpenCategoryHover(availableCategoryName)}
                  type="button"
                >
                  <span className={styles.categoryChipStart}>
                    <span className={styles.categoryLabel}>
                      {renderHighlightedText({
                        highlightClassName: sharedStyles.searchHighlight,
                        keyPrefix: `${availableCategoryName}-group`,
                        query,
                        text: availableCategoryName,
                      })}
                    </span>
                  </span>
                  <span className={styles.categoryChipEnd}>
                    {renderPickedRequirementIcons(
                      availableCategoryName,
                      pickedPerkRequirementCountInCategory,
                    )}
                    <span> {categoryCounts.get(availableCategoryName)}</span>
                  </span>
                </button>
              </div>

              {isCategoryExpanded ? (
                <div className={styles.perkGroupPanel} data-planner-blank-space="">
                  <p className={styles.perkGroupHeading} data-testid="perk-group-heading">
                    Perk groups
                  </p>
                  <button
                    aria-label={`Show all perk groups ${formatPerkCount(categoryCounts.get(availableCategoryName))}`}
                    aria-pressed={isAllPerkGroupsSelectionActive}
                    className={styles.perkGroupChip}
                    onClick={() => onResetCategoryPerkGroups(availableCategoryName)}
                    type="button"
                  >
                    <span className={styles.perkGroupChipStart}>All perk groups</span>
                    <span className={styles.perkGroupChipEnd}>
                      {' '}
                      {categoryCounts.get(availableCategoryName)}
                    </span>
                  </button>
                  {activePerkGroupOptions.map((perkGroupOption) => {
                    const pickedPerkRequirementCountInPerkGroup =
                      pickedPerkRequirementCountsByPerkGroup.get(perkGroupOption.perkGroupId) ?? {
                        mustHave: 0,
                        optional: 0,
                      }
                    const isSelectedPerkGroup = selectedPerkGroupIds.includes(
                      perkGroupOption.perkGroupId,
                    )
                    const perkGroupKey = getPerkGroupHoverKey({
                      categoryName: availableCategoryName,
                      perkGroupId: perkGroupOption.perkGroupId,
                    })
                    const isPerkGroupHighlighted =
                      emphasizedPerkGroupKeys.has(perkGroupKey) ||
                      hoveredPerkPlacementPerkGroupKeys.has(perkGroupKey)
                    const isAncientScrollPerkGroup = isAncientScrollLearnablePerkGroupId(
                      perkGroupOption.perkGroupId,
                    )
                    return (
                      <button
                        aria-label={`Select perk group ${perkGroupOption.perkGroupName} ${formatPerkCount(perkGroupOption.perkCount)}`}
                        aria-pressed={isSelectedPerkGroup}
                        className={styles.perkGroupChip}
                        data-ancient-scroll-perk-group={isAncientScrollPerkGroup}
                        data-highlighted={isPerkGroupHighlighted}
                        key={perkGroupOption.perkGroupId}
                        onBlur={() => onClosePerkGroupHover(perkGroupKey)}
                        onClick={() =>
                          onPerkGroupSelect(availableCategoryName, perkGroupOption.perkGroupId)
                        }
                        onFocus={() =>
                          onOpenPerkGroupHover(availableCategoryName, perkGroupOption.perkGroupId)
                        }
                        onMouseEnter={() =>
                          onOpenPerkGroupHover(availableCategoryName, perkGroupOption.perkGroupId)
                        }
                        onMouseLeave={() => onClosePerkGroupHover(perkGroupKey)}
                        type="button"
                      >
                        <span className={styles.perkGroupChipStart}>
                          <span className={styles.perkGroupLabel} data-testid="perk-group-label">
                            {renderHighlightedText({
                              highlightClassName: sharedStyles.searchHighlight,
                              keyPrefix: `${availableCategoryName}-${perkGroupOption.perkGroupId}-perk-group`,
                              query,
                              text: perkGroupOption.perkGroupName,
                            })}
                          </span>
                          {isAncientScrollPerkGroup ? (
                            <AncientScrollPerkGroupMarker
                              className={styles.perkGroupAncientScrollMarker}
                            />
                          ) : null}
                        </span>
                        <span className={styles.perkGroupChipEnd}>
                          {renderPickedRequirementIcons(
                            perkGroupOption.perkGroupId,
                            pickedPerkRequirementCountInPerkGroup,
                          )}
                          <span data-testid="perk-group-count"> {perkGroupOption.perkCount}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </aside>
  )
}
