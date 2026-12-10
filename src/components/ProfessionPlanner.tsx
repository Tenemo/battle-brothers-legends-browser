import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import rawCatalog from '../data/legends-professions.json'
import type { ProfessionCatalog } from '../types/legends-perks'
import { getGameIconUrl } from '../lib/game-icon-url'
import { copyTextToClipboard } from '../lib/use-build-share-link'
import styles from './ProfessionPlanner.module.scss'

const catalog: ProfessionCatalog = rawCatalog
const backgrounds = catalog.backgrounds.toSorted(
  (a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key),
)
const professions = catalog.professions.toSorted((a, b) => a.name.localeCompare(b.name))
const names = new Map(professions.map((p) => [p.key, p.name]))
const restricted = new Set([...catalog.favouredEnemies, ...backgrounds.flatMap((b) => b.special)])

function availableProfessions(
  background: ProfessionCatalog['backgrounds'][number],
  extraRoot: string,
  enemy: string,
  plan: string[],
) {
  const scholarIndex = plan.indexOf('LegendScholar')
  const earnsBonus =
    background.known.includes('LegendScholar') ||
    (scholarIndex >= 0 && scholarIndex + 1 < catalog.scholarPointLevel)
  if (plan.length >= catalog.levels.length + Number(earnsBonus)) return []
  const learned = new Set([...background.known, ...plan])
  const roots = new Set([
    ...catalog.roots,
    ...background.roots,
    ...background.special,
    extraRoot,
    enemy,
  ])
  const edges = [...catalog.unlocks, ...background.unlocks]
  return professions.filter((p) => {
    if (background.hidden.includes(p.key) || learned.has(p.key)) return false
    if (restricted.has(p.key) && !background.special.includes(p.key) && p.key !== enemy)
      return false
    const parents = edges.filter(
      (edge) => edge.to === p.key && !background.hidden.includes(edge.from),
    )
    return parents.length ? parents.some((edge) => learned.has(edge.from)) : roots.has(p.key)
  })
}

export function ProfessionPlanner() {
  const dialog = useRef<HTMLDialogElement>(null)
  const openedFromLink = useRef(false)
  const planHeading = useRef<HTMLHeadingElement>(null)
  const [backgroundKey, setBackgroundKey] = useState('Apprentice')
  const [extraRoot, setExtraRoot] = useState('')
  const [enemy, setEnemy] = useState('')
  const [plan, setPlan] = useState<string[]>([])
  const background = backgrounds.find((b) => b.key === backgroundKey)!
  const [isOpen, setIsOpen] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const available = availableProfessions(background, extraRoot, enemy, plan)
  useEffect(() => {
    function restorePlan() {
      const params = new URLSearchParams(location.hash.slice(1))
      const selected = backgrounds.find((item) => item.key === params.get('profession-background'))
      if (!selected) {
        if (openedFromLink.current) dialog.current?.close()
        openedFromLink.current = false
        return
      }
      openedFromLink.current = true
      setShareMessage('')
      const root = params.get('root') ?? '',
        favoured = params.get('enemy') ?? ''
      const rolledRoot =
        catalog.extraRoots.includes(root) &&
        ![...selected.known, ...selected.roots, ...selected.hidden].includes(root)
          ? root
          : ''
      const rolledEnemy =
        selected.favouredEnemyChance > 0 &&
        catalog.favouredEnemies.includes(favoured) &&
        ![...selected.hidden, ...selected.special].includes(favoured)
          ? favoured
          : ''
      const choices: string[] = []
      for (const key of (params.get('plan') ?? '').split(',').slice(0, professions.length)) {
        if (
          availableProfessions(selected, rolledRoot, rolledEnemy, choices).some(
            (p) => p.key === key,
          )
        )
          choices.push(key)
      }
      setBackgroundKey(selected.key)
      setExtraRoot(rolledRoot)
      setEnemy(rolledEnemy)
      setPlan(choices)
      setIsOpen(true)
      dialog.current?.showModal()
    }
    restorePlan()
    window.addEventListener('hashchange', restorePlan)
    return () => window.removeEventListener('hashchange', restorePlan)
  }, [])
  function updatePlannedProfessions(nextPlan: string[]) {
    flushSync(() => {
      setPlan(nextPlan)
      setShareMessage('')
    })
    planHeading.current?.focus()
  }
  async function share() {
    const url = new URL(window.location.href)
    url.hash = new URLSearchParams({
      'profession-background': backgroundKey,
      root: extraRoot,
      enemy,
      plan: plan.join(','),
    }).toString()
    try {
      await copyTextToClipboard(url.href, dialog.current ?? document.body)
      setShareMessage('Profession link copied.')
    } catch {
      setShareMessage(url.href)
    }
  }
  return (
    <>
      <button
        aria-haspopup="dialog"
        className={styles.trigger}
        type="button"
        onClick={() => {
          setIsOpen(true)
          setShareMessage('')
          dialog.current?.showModal()
        }}
      >
        Professions
      </button>
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-labelledby="profession-heading"
        onClose={() => {
          setIsOpen(false)
          if (!openedFromLink.current) return
          openedFromLink.current = false
          const url = new URL(window.location.href)
          const params = new URLSearchParams(url.hash.slice(1))
          for (const key of ['profession-background', 'root', 'enemy', 'plan']) params.delete(key)
          url.hash = params.toString()
          window.history.replaceState(window.history.state, '', url)
        }}
      >
        {isOpen && (
          <>
            <form method="dialog">
              <button autoFocus>Close</button>
            </form>
            <h2 id="profession-heading">Profession planner</h2>
            <p>
              Camp work earns profession points independently of combat levels. Each profession
              level grants one point. Experience thresholds in work hours:{' '}
              {catalog.levels.join(', ')}. Idle stations earn {catalog.passiveMultiplier * 100}%
              experience. Scholar earns {Math.round((catalog.scholarMultiplier - 1) * 100)}% extra
              experience and grants a bonus point at profession level {catalog.scholarPointLevel}.
            </p>
            <label>
              Background{' '}
              <select
                value={backgroundKey}
                onChange={(event) => {
                  setShareMessage('')
                  setBackgroundKey(event.target.value)
                  setPlan([])
                  setExtraRoot('')
                  setEnemy('')
                }}
              >
                {backgrounds.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.name}
                    {backgrounds.some((other) => other !== b && other.name === b.name)
                      ? ' (' + b.key + ')'
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Rolled extra root{' '}
              <select
                value={extraRoot}
                onChange={(event) => {
                  setShareMessage('')
                  setExtraRoot(event.target.value)
                  setPlan([])
                }}
              >
                <option value="">Unknown</option>
                {catalog.extraRoots
                  .filter(
                    (key) =>
                      !background.roots.includes(key) &&
                      !background.known.includes(key) &&
                      !background.hidden.includes(key),
                  )
                  .map((key) => (
                    <option key={key} value={key}>
                      {names.get(key)}
                    </option>
                  ))}
              </select>
            </label>
            {background.favouredEnemyChance > 0 && (
              <label>
                Rolled favoured enemy ({background.favouredEnemyChance}% chance){' '}
                <select
                  value={enemy}
                  onChange={(event) => {
                    setShareMessage('')
                    setEnemy(event.target.value)
                    setPlan([])
                  }}
                >
                  <option value="">None selected</option>
                  {catalog.favouredEnemies
                    .filter(
                      (key) =>
                        !background.special.includes(key) && !background.hidden.includes(key),
                    )
                    .map((key) => (
                      <option key={key} value={key}>
                        {names.get(key)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <p>
              Known at recruitment:{' '}
              {background.known.map((key) => names.get(key)).join(', ') || 'None'}
            </p>
            <h3 ref={planHeading} tabIndex={-1}>
              Planned professions ({plan.length} {plan.length === 1 ? 'point' : 'points'})
            </h3>
            {plan.length > 0 && (
              <>
                <ol>
                  {plan.map((key) => (
                    <li key={key}>{names.get(key)}</li>
                  ))}
                </ol>
                <button type="button" onClick={() => updatePlannedProfessions(plan.slice(0, -1))}>
                  Undo last choice
                </button>
              </>
            )}
            <h3>Available to learn</h3>
            {available.length === 0 && <p>No further picks are available for this plan.</p>}
            <ul>
              {available.map((profession) => (
                <li key={profession.key}>
                  <button
                    type="button"
                    onClick={() => updatePlannedProfessions([...plan, profession.key])}
                  >
                    <img
                      src={getGameIconUrl(profession.iconPath, 32) ?? undefined}
                      alt=""
                      width="32"
                      height="32"
                    />
                    {profession.name}
                  </button>
                  <p>{profession.description}</p>
                </li>
              ))}
            </ul>
            <button type="button" onClick={share}>
              Copy profession plan link
            </button>
            <output className={styles.shareMessage}>{shareMessage}</output>
          </>
        )}
      </dialog>
    </>
  )
}
