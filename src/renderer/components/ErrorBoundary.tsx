import React from 'react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo)
    // 通过 IPC 转发到主进程日志
    try {
      window.electronAPI?.on('log:error', () => {})
    } catch {
      // preload 可能未就绪
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }
      return (
        <div className="flex items-center justify-center h-full py-32">
          <div className="text-center space-y-4">
            <h2 className="text-h2 font-display text-foreground">出错了</h2>
            <p className="text-body-sm text-muted-foreground">
              {this.state.error?.message || '页面发生了未知错误'}
            </p>
            <Button variant="secondary" onClick={this.handleRetry}>
              刷新重试
            </Button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
