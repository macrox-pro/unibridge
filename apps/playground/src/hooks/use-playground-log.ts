import { isUnibridgeError } from '@unibridge/core'
import { useCallback, useState } from 'react'

import { formatError } from '../lib/report'

export function usePlaygroundLog() {
  const [log, setLog] = useState<string[]>([])

  const appendLog = useCallback((line: string) => {
    setLog((lines) => [line, ...lines])
  }, [])

  const clearLog = useCallback(() => {
    setLog([])
  }, [])

  const replaceLog = useCallback((lines: string[]) => {
    setLog(lines)
  }, [])

  const runAction = useCallback(
    async (label: string, fn: () => void | Promise<void>) => {
      try {
        await fn()
        appendLog(`[ok] ${label}`)
      } catch (error) {
        if (isUnibridgeError(error)) {
          appendLog(`[err ${error.code}] ${label}: ${error.message}`)
        } else {
          appendLog(`[err] ${label}: ${formatError(error)}`)
        }
      }
    },
    [appendLog],
  )

  const copyText = useCallback(
    async (label: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        appendLog(`[ok] ${label}`)
      } catch (error) {
        appendLog(`[err] ${label}: ${formatError(error)}`)
      }
    },
    [appendLog],
  )

  return { log, setLog, appendLog, clearLog, replaceLog, runAction, copyText }
}
