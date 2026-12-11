import { useEffect, useEffectEvent } from 'react'

export function useEmptyPlannerClick(enabled: boolean, onDeselect: () => void) {
  const deselect = useEffectEvent(onDeselect)

  useEffect(() => {
    if (!enabled) return

    let press: PointerEvent | null = null

    function handlePointerDown(event: PointerEvent) {
      press = null
      const target = event.target
      // Only a direct hit on an explicitly marked layout surface counts as empty.
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        !(target instanceof HTMLElement) ||
        !target.matches(
          '[data-planner-blank-space], [data-planner-blank-space] > [data-viewport-type]',
        ) ||
        document.querySelector('dialog[open], [aria-modal="true"], [data-planner-filter-popover]')
      ) {
        return
      }

      // Scrollbars live on the container, outside its client area.
      const bounds = target.getBoundingClientRect()
      const x = event.clientX - bounds.left - target.clientLeft
      const y = event.clientY - bounds.top - target.clientTop
      if (x >= 0 && y >= 0 && x < target.clientWidth && y < target.clientHeight) press = event
    }

    function handleClick(event: MouseEvent) {
      const start = press
      press = null
      if (
        start &&
        start.target === event.target &&
        event.detail > 0 &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey &&
        Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) <= 5 &&
        !window.getSelection()?.toString()
      ) {
        deselect()
      }
    }

    function cancelPress() {
      press = null
    }

    document.addEventListener('pointerdown', handlePointerDown, true)
    document.addEventListener('pointercancel', cancelPress, true)
    document.addEventListener('click', handleClick)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true)
      document.removeEventListener('pointercancel', cancelPress, true)
      document.removeEventListener('click', handleClick)
    }
  }, [enabled])
}
