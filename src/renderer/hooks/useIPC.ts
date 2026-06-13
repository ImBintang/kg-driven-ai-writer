import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/toast'

interface UseIPCResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => void
}

/**
 * 通用 IPC 调用 Hook，封装 loading/error/data 三态
 */
export function useIPC<T>(invokeFn: () => Promise<T>, deps: unknown[] = []): UseIPCResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const execute = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await invokeFn()
      setData(result)
    } catch (err: any) {
      const message = err?.message || '未知错误'
      setError(message)
      toast.error('操作失败', { description: message })
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    execute()
  }, [execute])

  return { data, loading, error, refetch: execute }
}

/**
 * 一次性 IPC 调用（非 Hook），带错误 toast
 */
export async function invokeIPCSafe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn()
  } catch (err: any) {
    const message = err?.message || '未知错误'
    toast.error('操作失败', { description: message })
    return null
  }
}
