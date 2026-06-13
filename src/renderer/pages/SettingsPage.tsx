import { useEffect, useState, useCallback } from 'react'
import { Settings, Eye, EyeOff, LoaderCircle, CheckCircle, XCircle, Trash2, ChevronDown } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { toast } from '@/components/ui/toast'

// ─── 预设模型列表 ───

const PRESET_MODELS: Record<string, string[]> = {
  flash: ['qwen-1.8b', 'deepseek-v2-lite', 'gpt-4o-mini', 'claude-3-haiku'],
  pro: ['gpt-4o-mini', 'claude-3-haiku', 'deepseek-v2', 'qwen-max', 'deepseek-v3'],
  thinking: ['claude-opus-4', 'gpt-4o', 'deepseek-r1'],
}

const TIER_LABELS: Record<string, string> = {
  flash: 'Flash（轻量）',
  pro: 'Pro（标准）',
  thinking: 'Thinking（深度）',
}

const TIER_DESCS: Record<string, string> = {
  flash: '用于实体提取等轻量任务，要求低延迟',
  pro: '用于情节提取、大纲生成等标准任务',
  thinking: '用于复杂推理任务，可选',
}

// ─── ModelSelector 内联组件 ───

interface ModelSelectorProps {
  tier: 'flash' | 'pro' | 'thinking'
  value: string
  onChange: (model: string) => void
  testing: boolean
  testResult: TestResult | null
  onTest: () => void
}

function ModelSelector({ tier, value, onChange, testing, testResult, onTest }: ModelSelectorProps) {
  const [customMode, setCustomMode] = useState(false)

  const presets = PRESET_MODELS[tier] || []
  const isPreset = presets.includes(value) && !customMode

  useEffect(() => {
    if (!presets.includes(value) && value) {
      setCustomMode(true)
    }
  }, [value, presets])

  return (
    <div className="space-y-3 p-4 bg-muted/30 rounded-lg">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-body font-medium text-foreground">{TIER_LABELS[tier]}</h4>
          <p className="text-caption text-muted-foreground">{TIER_DESCS[tier]}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={onTest}
          disabled={testing || !value}
          className="flex items-center gap-1.5"
        >
          {testing ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle className="h-3.5 w-3.5" />
          )}
          测试连接
        </Button>
      </div>

      {/* 预设选择 */}
      <div className="flex flex-wrap gap-2">
        {presets.map((model) => (
          <button
            key={model}
            onClick={() => {
              onChange(model)
              setCustomMode(false)
            }}
            className={`px-3 py-1.5 rounded-md text-caption transition-colors ${
              model === value && !customMode
                ? 'bg-accent text-ink-bright'
                : 'bg-card text-muted-foreground hover:text-foreground border border-border'
            }`}
          >
            {model}
          </button>
        ))}
        <button
          onClick={() => {
            setCustomMode(true)
            if (!value) onChange('')
          }}
          className={`px-3 py-1.5 rounded-md text-caption transition-colors ${
            customMode
              ? 'bg-accent text-ink-bright'
              : 'bg-card text-muted-foreground hover:text-foreground border border-border'
          }`}
        >
          自定义
        </button>
      </div>

      {/* 自定义输入 */}
      {customMode && (
        <Input
          placeholder="输入自定义模型名……"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="max-w-md"
        />
      )}

      {/* 测试结果 */}
      {testResult && (
        <div
          className={`flex items-center gap-2 text-caption ${
            testResult.success ? 'text-green-600 dark:text-green-400' : 'text-danger'
          }`}
        >
          {testResult.success ? (
            <>
              <CheckCircle className="h-3.5 w-3.5" />
              <span>
                连接成功 — {testResult.modelName} — {testResult.latencyMs}ms
              </span>
            </>
          ) : (
            <>
              <XCircle className="h-3.5 w-3.5" />
              <span>{testResult.error || '连接失败'}</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ─── SettingsPage ───

export function SettingsPage() {
  const [dataPath, setDataPath] = useState('')
  const [appVersion, setAppVersion] = useState('')

  // API 配置状态
  const [apiUrl, setApiUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [flashModel, setFlashModel] = useState('qwen-1.8b')
  const [proModel, setProModel] = useState('gpt-4o-mini')
  const [thinkingModel, setThinkingModel] = useState('')
  const [flashBackups, setFlashBackups] = useState('')
  const [proBackups, setProBackups] = useState('')
  const [degradationEnabled, setDegradationEnabled] = useState(true)
  const [savingConfig, setSavingConfig] = useState(false)

  // 测试状态
  const [testStates, setTestStates] = useState<Record<string, { testing: boolean; result: TestResult | null }>>({
    flash: { testing: false, result: null },
    pro: { testing: false, result: null },
    thinking: { testing: false, result: null },
  })

  // 缓存状态
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null)

  // 迁移状态
  const [migrationOpen, setMigrationOpen] = useState(false)
  const [migrationTarget, setMigrationTarget] = useState('')
  const [migrationProgress, setMigrationProgress] = useState<number | null>(null)
  const [migrationBusy, setMigrationBusy] = useState(false)

  // 初始加载
  useEffect(() => {
    window.electronAPI.system.getDataPath().then(setDataPath).catch(() => {})
    window.electronAPI.system.getAppVersion().then(setAppVersion).catch(() => {})
    loadConfig()
    loadCacheStats()
  }, [])

  const loadConfig = async () => {
    try {
      const res = await window.electronAPI.apiConfig.get()
      if (res.success && res.data) {
        const c = res.data
        setApiUrl(c.apiUrl || '')
        // apiKey 不预填（脱敏显示），除非用户主动编辑
        setFlashModel(c.flashModel)
        setProModel(c.proModel)
        setThinkingModel(c.thinkingModel || '')
        setFlashBackups(c.flashBackupModels || '')
        setProBackups(c.proBackupModels || '')
        setDegradationEnabled(c.degradationEnabled)
      }
    } catch {
      // 首次加载无配置
    }
  }

  const loadCacheStats = async () => {
    try {
      const res = await window.electronAPI.cache.stats()
      if (res.success && res.data) {
        setCacheStats(res.data)
      }
    } catch {
      // ignore
    }
  }

  const handleSaveConfig = useCallback(async () => {
    setSavingConfig(true)
    try {
      const res = await window.electronAPI.apiConfig.update({
        apiUrl,
        apiKey: apiKey || undefined,  // 空字符串不更新 key
        flashModel,
        proModel,
        thinkingModel: thinkingModel || undefined,
        flashBackupModels: flashBackups || undefined,
        proBackupModels: proBackups || undefined,
        degradationEnabled,
      })
      if (res.success) {
        toast.success('API 配置已保存')
        setApiKey('')  // 清除明文 key
        // 更新脱敏显示
        if (res.data) {
          setFlashModel(res.data.flashModel)
          setProModel(res.data.proModel)
          setThinkingModel(res.data.thinkingModel || '')
        }
      } else {
        toast.error(res.error || '保存失败')
      }
    } catch (err) {
      toast.error('保存配置失败')
    } finally {
      setSavingConfig(false)
    }
  }, [apiUrl, apiKey, flashModel, proModel, thinkingModel, flashBackups, proBackups, degradationEnabled])

  const handleTestConnection = useCallback(async (tier: 'flash' | 'pro' | 'thinking') => {
    setTestStates((prev) => ({ ...prev, [tier]: { testing: true, result: null } }))
    try {
      const result = await window.electronAPI.apiConfig.testConnection(tier)
      setTestStates((prev) => ({ ...prev, [tier]: { testing: false, result } }))
    } catch {
      setTestStates((prev) => ({
        ...prev,
        [tier]: { testing: false, result: { success: false, modelName: '', latencyMs: 0, error: '测试失败', errorCode: 'unknown' } },
      }))
    }
  }, [])

  const handleClearExpiredCache = async () => {
    try {
      const res = await window.electronAPI.cache.clearExpired()
      if (res.success) {
        toast.success(`已清除 ${res.cleared || 0} 条过期缓存`)
        loadCacheStats()
      }
    } catch {
      toast.error('清除过期缓存失败')
    }
  }

  const handleClearAllCache = async () => {
    if (!window.confirm('确定清空全部 LLM 缓存？此操作不可撤销。')) return
    try {
      const res = await window.electronAPI.cache.clear()
      if (res.success) {
        toast.success('已清空全部缓存')
        loadCacheStats()
      }
    } catch {
      toast.error('清空缓存失败')
    }
  }

  const handleSelectDataPath = async () => {
    const selected = await window.electronAPI.system.selectDirectory()
    if (selected) {
      setMigrationTarget(selected)
      setMigrationOpen(true)
    }
  }

  const handleConfirmMigration = async () => {
    if (!migrationTarget) return
    setMigrationBusy(true)
    setMigrationProgress(0)

    // 监听迁移进度
    const unsubscribe = window.electronAPI.on('system:migration-progress', (pct: unknown) => {
      setMigrationProgress(pct as number)
    })

    try {
      const result = await window.electronAPI.system.setDataPath(migrationTarget)
      if (result.success) {
        setDataPath(migrationTarget)
        toast.success(`数据已迁移到 ${migrationTarget}，建议重启应用以使路径生效`)
        setMigrationOpen(false)
      } else {
        toast.error('迁移失败: ' + (result.error || '未知错误'))
      }
    } catch (err: any) {
      toast.error('迁移失败: ' + (err.message || ''))
    } finally {
      setMigrationBusy(false)
      setMigrationProgress(null)
      unsubscribe()
    }
  }

  const hasApiKey = apiKey.length > 0

  return (
    <ErrorBoundary>
      <div className="max-w-5xl mx-auto py-12 px-8 space-y-8">
        <div>
          <h1 className="text-h1 font-display text-foreground">设置</h1>
          <p className="mt-2 text-body text-muted-foreground">
            配置 LLM API 连接、管理缓存、调整数据存储路径
          </p>
        </div>

        {/* API 配置 */}
        <Card>
          <div className="flex items-center gap-2 mb-6">
            <Settings className="h-5 w-5 text-accent" />
            <h3 className="text-h3 font-display text-foreground">API 配置</h3>
          </div>

          <div className="space-y-6">
            {/* API URL */}
            <div>
              <label className="block text-body-sm font-medium text-foreground mb-1.5">
                API 地址
              </label>
              <Input
                placeholder="https://api.openai.com"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
              />
              <p className="mt-1 text-caption text-muted-foreground">
                OpenAI 兼容的 API 端点，如 https://api.openai.com 或自定义代理地址
              </p>
            </div>

            {/* API Key */}
            <div>
              <label className="block text-body-sm font-medium text-foreground mb-1.5">
                API Key
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showKey ? 'text' : 'password'}
                    placeholder="sk-……"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <p className="mt-1 text-caption text-muted-foreground">
                {hasApiKey
                  ? '已输入新 Key，保存后将加密存储。留空则不更新已有 Key'
                  : 'Key 以加密方式存储，不显示明文。输入新 Key 以更新'}
              </p>
            </div>

            {/* 模型选择器 × 3 */}
            {(['flash', 'pro', 'thinking'] as const).map((tier) => (
              <ModelSelector
                key={tier}
                tier={tier}
                value={tier === 'flash' ? flashModel : tier === 'pro' ? proModel : thinkingModel}
                onChange={(v) => {
                  if (tier === 'flash') setFlashModel(v)
                  else if (tier === 'pro') setProModel(v)
                  else setThinkingModel(v)
                }}
                testing={testStates[tier].testing}
                testResult={testStates[tier].result}
                onTest={() => handleTestConnection(tier)}
              />
            ))}

            {/* 备用模型 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-body-sm font-medium text-foreground mb-1.5">
                  Flash 备用模型
                </label>
                <Input
                  placeholder='可选，JSON数组格式，如 ["gpt-4o-mini"]'
                  value={flashBackups}
                  onChange={(e) => setFlashBackups(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-body-sm font-medium text-foreground mb-1.5">
                  Pro 备用模型
                </label>
                <Input
                  placeholder='可选，JSON数组格式，如 ["deepseek-v2"]'
                  value={proBackups}
                  onChange={(e) => setProBackups(e.target.value)}
                />
              </div>
            </div>

            {/* 降级开关 */}
            <div className="flex items-center gap-3">
              <Checkbox
                id="degradation-enabled"
                checked={degradationEnabled}
                onCheckedChange={(checked) => setDegradationEnabled(checked === true)}
              />
              <label htmlFor="degradation-enabled" className="text-body-sm text-foreground cursor-pointer">
                启用模型降级（主模型失败时自动降级到备用模型/下一层级）
              </label>
            </div>

            {/* 保存按钮 */}
            <div className="flex gap-3 pt-2">
              <Button onClick={handleSaveConfig} disabled={savingConfig}>
                {savingConfig ? (
                  <>
                    <LoaderCircle className="h-4 w-4 mr-2 animate-spin" />
                    保存中……
                  </>
                ) : (
                  '保存配置'
                )}
              </Button>
              <Button variant="secondary" onClick={loadConfig}>
                重置
              </Button>
            </div>
          </div>
        </Card>

        {/* 缓存管理 */}
        <Card>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-accent" />
              <h3 className="text-h3 font-display text-foreground">缓存管理</h3>
            </div>
            <div className="flex items-center gap-2 text-caption text-muted-foreground">
              <Button variant="secondary" size="sm" onClick={loadCacheStats}>
                刷新
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-8 mb-4">
            <div>
              <span className="text-caption text-muted-foreground">缓存条数</span>
              <p className="text-h2 font-number text-foreground">{cacheStats?.total ?? '-'}</p>
            </div>
            <div>
              <span className="text-caption text-muted-foreground">占用空间</span>
              <p className="text-h2 font-number text-foreground">
                {cacheStats?.totalSize ? `${(cacheStats.totalSize / 1024).toFixed(1)} KB` : '-'}
              </p>
            </div>
            <div className="flex-1" />
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={handleClearExpiredCache}>
                清除过期缓存
              </Button>
              <Button variant="secondary" size="sm" onClick={handleClearAllCache}>
                清空全部缓存
              </Button>
            </div>
          </div>
          <p className="text-caption text-muted-foreground">
            LLM 响应缓存自动在 7 天后过期。相同请求命中缓存时直接返回，不消耗 API 调用。
          </p>
        </Card>

        {/* 存储路径 */}
        <Card>
          <h3 className="text-h3 font-display text-foreground">存储路径</h3>
          <p className="mt-1 text-body-sm text-muted-foreground">
            所有本地数据的存储位置
          </p>
          <div className="mt-4 flex items-center gap-4">
            <code className="flex-1 text-body-sm bg-muted px-3 py-2 rounded-md text-foreground">
              {dataPath || '加载中...'}
            </code>
            <Button variant="secondary" onClick={handleSelectDataPath}>
              更改路径
            </Button>
          </div>
        </Card>

        {/* 迁移确认弹窗 */}
        <Dialog open={migrationOpen} onOpenChange={(open) => !open && setMigrationOpen(false)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>确认迁移数据路径</DialogTitle>
              <DialogDescription>
                将把所有数据从当前路径复制到新路径。迁移完成后建议重启应用。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="text-body-sm">
                <span className="text-muted-foreground">当前路径：</span>
                <code className="text-foreground bg-muted px-1 rounded">{dataPath}</code>
              </div>
              <div className="text-body-sm">
                <span className="text-muted-foreground">目标路径：</span>
                <code className="text-foreground bg-muted px-1 rounded">{migrationTarget}</code>
              </div>
              {migrationProgress !== null && (
                <div className="space-y-2">
                  <Progress value={migrationProgress} />
                  <p className="text-caption text-muted-foreground text-center">
                    迁移中…… {migrationProgress}%
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => setMigrationOpen(false)} disabled={migrationBusy}>
                取消
              </Button>
              <Button onClick={handleConfirmMigration} disabled={migrationBusy}>
                {migrationBusy ? '迁移中……' : '确认迁移'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 关于 */}
        <Card>
          <h3 className="text-h3 font-display text-foreground">关于</h3>
          <p className="mt-1 text-body-sm text-muted-foreground">
            KG AI Writer — AI 驱动的网文创作助手
          </p>
          <p className="mt-2 text-caption text-muted-foreground">
            版本 {appVersion || '1.0.0'}
          </p>
        </Card>
      </div>
    </ErrorBoundary>
  )
}
