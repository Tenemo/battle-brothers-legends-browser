import type { ReactNode } from 'react'
import '@fontsource/cinzel/700.css'
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/source-sans-3/700.css'
import styles from './App.module.scss'
import { AppHero } from './components/AppHero'
import { PlannerExperience } from './PlannerExperience'
import {
  allPerkGroupCount,
  legendsModRepositoryUrl,
  legendsPerkCatalogDataset,
  personalProjectsUrl,
  repositoryUrl,
} from './app-data'

export function PlannerHeader() {
  return (
    <AppHero
      legendsModRepositoryUrl={legendsModRepositoryUrl}
      modVersion={legendsPerkCatalogDataset.referenceVersion.replace(/^reference-mod_/, '')}
      perkCount={legendsPerkCatalogDataset.perks.length}
      perkGroupCount={allPerkGroupCount}
      personalProjectsUrl={personalProjectsUrl}
      repositoryUrl={repositoryUrl}
    />
  )
}

export function AppFrame({ header, planner }: { header: ReactNode; planner: ReactNode }) {
  return (
    <div className={styles.appShell} data-planner-blank-space="" data-testid="app-shell">
      <a className={styles.skipLink} href="#main-content" tabIndex={0}>
        Skip to main content
      </a>
      <a className={styles.skipLink} href="#background-rankings" tabIndex={0}>
        Skip to background rankings
      </a>
      <div className={styles.backgroundRunes} aria-hidden="true" />
      {header}
      {planner}
    </div>
  )
}

export default function App() {
  return <AppFrame header={<PlannerHeader />} planner={<PlannerExperience />} />
}
