import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.scss'
import './styles/tokens.scss'
import App, { PlannerHeader } from './App'
import { PlannerExperience } from './PlannerExperience'

function mountPlanner() {
  const root = document.getElementById('root')!
  const header = document.getElementById('planner-header-root')
  const planner = document.getElementById('planner-content-root')

  if (header && planner) {
    const isSharedBuild = document.documentElement.dataset.battleBrothersClientRender === 'true'
    // Only release controls that were enabled when the static shell was generated.
    for (const control of root.querySelectorAll('[data-startup-disabled]')) {
      control.removeAttribute('disabled')
      control.removeAttribute('data-startup-disabled')
    }
    flushSync(() => {
      hydrateRoot(
        header,
        <StrictMode>
          <PlannerHeader />
        </StrictMode>,
        { identifierPrefix: 'header-' },
      )
      const content = (
        <StrictMode>
          <PlannerExperience />
        </StrictMode>
      )
      if (isSharedBuild) createRoot(planner, { identifierPrefix: 'planner-' }).render(content)
      else hydrateRoot(planner, content, { identifierPrefix: 'planner-' })
    })
    document.documentElement.dataset.battleBrothersClientRenderReady = 'true'
    delete document.documentElement.dataset.battleBrothersStaticShellReady
    root.removeAttribute('aria-busy')
    performance.mark('planner-controls-ready')
  } else {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  }
}

// The production loader imports the entry from the head while the HTML can still be streaming.
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', mountPlanner, { once: true })
else mountPlanner()
