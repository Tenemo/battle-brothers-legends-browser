import { renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { BackgroundFitView } from '../src/lib/background-fit'
import * as worker from '../src/lib/background-fit-worker-client'
import { useBackgroundFitView } from '../src/lib/use-background-fit-view'

test.each(['success', 'error'] as const)(
  'publishes the worker %s while idle callbacks are pending',
  async (outcome) => {
    const idle = vi.fn(() => 1)
    const cancelIdle = vi.fn()
    vi.stubGlobal('requestIdleCallback', idle)
    vi.stubGlobal('cancelIdleCallback', cancelIdle)
    const view: BackgroundFitView = {
      rankedBackgroundFits: [],
      supportedBuildTargetPerkGroups: [],
      unsupportedBuildTargetPerkGroups: [],
    }
    const client = vi.spyOn(worker, 'createBackgroundFitWorkerClient').mockReturnValue({
      calculateBackgroundFitView: (_input, options) => {
        options?.onProgress?.({ checkedBackgroundCount: 0, totalBackgroundCount: 1 })
        return {
          requestId: 1,
          promise:
            outcome === 'success'
              ? Promise.resolve(view)
              : Promise.reject(new Error('Worker failed')),
        }
      },
      dispose: vi.fn(),
    })
    const options = {
      allPerksById: new Map(),
      optionalPickedPerkIds: [],
      pickedPerkIds: [],
      shouldAllowBackgroundStudyBook: true,
      shouldAllowBackgroundStudyScroll: true,
      shouldAllowSecondBackgroundStudyScroll: false,
      shouldLoadBackgroundFitView: true,
    }
    const { result, unmount } = renderHook(() => useBackgroundFitView(options))
    try {
      expect(idle).toHaveBeenCalled()
      await waitFor(() => expect(result.current.isBackgroundFitViewLoading).toBe(false))
      if (outcome === 'success') expect(result.current.completedBackgroundFitView).toBe(view)
      else expect(result.current.backgroundFitErrorMessage).toBe('Worker failed')
      expect(cancelIdle).toHaveBeenCalledWith(1)
    } finally {
      unmount()
      client.mockRestore()
      vi.unstubAllGlobals()
    }
  },
)
