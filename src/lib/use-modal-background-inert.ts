import { useEffect, type RefObject } from 'react'

type ModalBackgroundElementState = {
  ariaHidden: string | null
  element: HTMLElement
  hadInert: boolean
}

export function useModalBackgroundInert(backdropRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const backdropElement = backdropRef.current
    const containerElement = backdropElement?.parentElement

    if (!backdropElement || !containerElement) {
      return
    }

    const backgroundElementStates: ModalBackgroundElementState[] = []
    let activeBranch: HTMLElement = backdropElement
    while (activeBranch.parentElement && activeBranch !== document.body) {
      for (const sibling of activeBranch.parentElement.children) {
        if (
          sibling instanceof HTMLElement &&
          sibling !== activeBranch &&
          !sibling.matches('script,style,template,link')
        ) {
          backgroundElementStates.push({
            element: sibling,
            ariaHidden: sibling.getAttribute('aria-hidden'),
            hadInert: sibling.hasAttribute('inert'),
          })
        }
      }
      activeBranch = activeBranch.parentElement
    }

    for (const { element } of backgroundElementStates) {
      element.setAttribute('aria-hidden', 'true')
      element.setAttribute('inert', '')
    }

    return () => {
      for (const { ariaHidden, element, hadInert } of backgroundElementStates) {
        if (ariaHidden === null) {
          element.removeAttribute('aria-hidden')
        } else {
          element.setAttribute('aria-hidden', ariaHidden)
        }

        if (!hadInert) {
          element.removeAttribute('inert')
        }
      }
    }
  }, [backdropRef])
}
