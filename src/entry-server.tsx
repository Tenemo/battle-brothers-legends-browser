import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { AppFrame, PlannerHeader } from './App'
import { PlannerExperience } from './PlannerExperience'
import styles from './App.module.scss'

export function renderAppToHtml(): string {
  // Separate roots let a shared build replace its planner while retaining the painted header.
  return renderToStaticMarkup(
    <AppFrame
      header={
        <div
          id="planner-header-root"
          className={styles.mountPoint}
          dangerouslySetInnerHTML={{
            __html: renderToString(<PlannerHeader />, { identifierPrefix: 'header-' }),
          }}
        />
      }
      planner={
        <div
          id="planner-content-root"
          className={styles.mountPoint}
          dangerouslySetInnerHTML={{
            __html: renderToString(<PlannerExperience />, { identifierPrefix: 'planner-' }),
          }}
        />
      }
    />,
  )
}
