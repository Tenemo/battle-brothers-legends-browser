import { useEffect, useState } from 'react'

type ShareBuildStatus = 'copied' | 'error' | 'idle'

function getBuildShareUrl(buildShareSearch: string): string {
  const buildSharePath = buildShareSearch ? `/${buildShareSearch}` : '/'

  if (typeof window === 'undefined') {
    return buildSharePath
  }

  return new URL(buildSharePath, window.location.origin).toString()
}

export async function copyTextToClipboard(
  text: string,
  container: HTMLElement = document.body,
): Promise<void> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Fall back to the selection-based copy path below.
    }
  }

  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.setAttribute('readonly', '')
  textArea.style.position = 'fixed'
  textArea.style.top = '0'
  textArea.style.left = '-9999px'
  const focusedElement = document.activeElement
  container.append(textArea)
  try {
    textArea.focus({ preventScroll: true })
    textArea.select()
    if (!document.execCommand('copy')) throw new Error('Clipboard copy failed.')
  } finally {
    textArea.remove()
    if (focusedElement instanceof HTMLElement) focusedElement.focus({ preventScroll: true })
  }
}

export async function copyBuildShareUrl(buildShareSearch: string): Promise<void> {
  await copyTextToClipboard(getBuildShareUrl(buildShareSearch))
}

export function useBuildShareLink({
  buildShareSearch,
  hasPickedPerks,
}: {
  buildShareSearch: string
  hasPickedPerks: boolean
}): {
  handleShareBuild: () => Promise<void>
  resetShareBuildStatus: () => void
  shareBuildStatus: ShareBuildStatus
} {
  const [shareBuildStatus, setShareBuildStatus] = useState<ShareBuildStatus>('idle')

  async function handleShareBuild() {
    if (!hasPickedPerks) {
      return
    }

    try {
      await copyBuildShareUrl(buildShareSearch)
      setShareBuildStatus('copied')
    } catch {
      setShareBuildStatus('error')
    }
  }

  function resetShareBuildStatus() {
    setShareBuildStatus('idle')
  }

  useEffect(() => {
    if (shareBuildStatus === 'idle') {
      return
    }

    const resetShareBuildStatusTimeout = window.setTimeout(() => {
      setShareBuildStatus('idle')
    }, 1600)

    return () => {
      window.clearTimeout(resetShareBuildStatusTimeout)
    }
  }, [shareBuildStatus])

  return {
    handleShareBuild,
    resetShareBuildStatus,
    shareBuildStatus,
  }
}
