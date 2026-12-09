import { useCallback, useEffect, useState } from 'react'
import {
  checkBackendHealth,
  checkDatabaseHealth,
} from '../services/api'

export type ServiceConnectivity = 'checking' | 'online' | 'degraded' | 'offline'

export type BackendHealthState = {
  status: ServiceConnectivity
  apiConnected: boolean
  dbConnected: boolean
  detail: string
  lastCheckedAt: string | null
  refresh: () => Promise<void>
}

export function useBackendHealth(): BackendHealthState {
  const [status, setStatus] = useState<ServiceConnectivity>('checking')
  const [apiConnected, setApiConnected] = useState(false)
  const [dbConnected, setDbConnected] = useState(false)
  const [detail, setDetail] = useState('Checking Flask & Supabase connection...')
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setStatus('checking')

    try {
      await checkBackendHealth()
      setApiConnected(true)

      try {
        await checkDatabaseHealth()
        setDbConnected(true)
        setStatus('online')
        setDetail('Flask OCR API and Supabase database are connected.')
      } catch (dbError) {
        setDbConnected(false)
        setStatus('degraded')
        setDetail(
          dbError instanceof Error
            ? `Flask API online, database check failed: ${dbError.message}`
            : 'Flask API online, but Supabase database check failed.'
        )
      }
    } catch {
      setApiConnected(false)
      setDbConnected(false)
      setStatus('offline')
      setDetail(
        'Cannot reach Flask backend at http://127.0.0.1:5000. Start backend/app.py to enable OCR and database operations.'
      )
    } finally {
      setLastCheckedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      )
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function runInitialCheck() {
      try {
        await checkBackendHealth()
        if (cancelled) return
        setApiConnected(true)

        try {
          await checkDatabaseHealth()
          if (cancelled) return
          setDbConnected(true)
          setStatus('online')
          setDetail('Flask OCR API and Supabase database are connected.')
        } catch (dbError) {
          if (cancelled) return
          setDbConnected(false)
          setStatus('degraded')
          setDetail(
            dbError instanceof Error
              ? `Flask API online, database check failed: ${dbError.message}`
              : 'Flask API online, but Supabase database check failed.'
          )
        }
      } catch {
        if (cancelled) return
        setApiConnected(false)
        setDbConnected(false)
        setStatus('offline')
        setDetail(
          'Cannot reach Flask backend at http://127.0.0.1:5000. Start backend/app.py to enable OCR and database operations.'
        )
      } finally {
        if (!cancelled) {
          setLastCheckedAt(
            new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })
          )
        }
      }
    }

    void runInitialCheck()

    return () => {
      cancelled = true
    }
  }, [])

  return {
    status,
    apiConnected,
    dbConnected,
    detail,
    lastCheckedAt,
    refresh,
  }
}
