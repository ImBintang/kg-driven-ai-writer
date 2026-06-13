import { useRef, useEffect, useCallback, useState } from 'react'

interface UseAutoSaveOptions {
  /** 内容变化时触发保存 */
  content: string
  /** 保存函数，返回 Promise */
  saveFn: () => Promise<void>
  /** 活跃输入 debounce 时间 (ms)，默认 2000 */
  debounceMs?: number
  /** 空闲定时保存间隔 (ms)，默认 30000 */
  idleIntervalMs?: number
}

interface UseAutoSaveReturn {
  /** 是否有未保存的修改 */
  isDirty: boolean
  /** 是否正在保存 */
  isSaving: boolean
  /** 最后保存时间 */
  lastSavedAt: string | null
  /** 手动触发保存 */
  forceSave: () => Promise<void>
}

export function useAutoSave({
  content,
  saveFn,
  debounceMs = 2000,
  idleIntervalMs = 30000,
}: UseAutoSaveOptions): UseAutoSaveReturn {
  const [isSaving, setIsSaving] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const lastSavedContentRef = useRef(content)
  const contentRef = useRef(content)
  const saveFnRef = useRef(saveFn)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const idleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isDirtyRef = useRef(false)
  const [isDirty, setIsDirty] = useState(false)

  // 保持 content/saveFn 引用最新
  contentRef.current = content
  saveFnRef.current = saveFn

  const doSave = useCallback(async () => {
    if (contentRef.current === lastSavedContentRef.current) return
    if (isSaving) return // 防止并发保存

    setIsSaving(true)
    try {
      await saveFnRef.current()
      lastSavedContentRef.current = contentRef.current
      setLastSavedAt(new Date().toISOString())
      isDirtyRef.current = false
      setIsDirty(false)
    } catch (_e) {
      // 保存失败：保持 isDirty 为 true，不做静默丢弃
    } finally {
      setIsSaving(false)
    }
  }, [isSaving])

  // 活跃输入 debounce
  useEffect(() => {
    // 内容未变则跳过
    if (content === lastSavedContentRef.current) return

    isDirtyRef.current = true
    setIsDirty(true)

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(doSave, debounceMs)

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [content, debounceMs, doSave])

  // 空闲定时保存
  useEffect(() => {
    idleTimerRef.current = setInterval(() => {
      if (contentRef.current !== lastSavedContentRef.current) {
        doSave()
      }
    }, idleIntervalMs)

    return () => {
      if (idleTimerRef.current) clearInterval(idleTimerRef.current)
    }
  }, [idleIntervalMs, doSave])

  // 失焦立即保存
  useEffect(() => {
    const onBlur = () => {
      if (contentRef.current !== lastSavedContentRef.current) {
        doSave()
      }
    }
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [doSave])

  const forceSave = useCallback(async () => {
    await doSave()
  }, [doSave])

  return { isDirty, isSaving, lastSavedAt, forceSave }
}
