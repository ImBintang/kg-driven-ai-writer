import { toast as sonnerToast } from 'sonner'
import { cn } from '@/lib/utils'

type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ToastOptions {
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  duration?: number
}

const typeStyles: Record<ToastType, string> = {
  success: 'border-l-accent',
  error: 'border-l-accent-red',
  warning: 'border-l-yellow-500',
  info: 'border-l-blue-500',
}

function showToast(type: ToastType, opts: ToastOptions) {
  sonnerToast.custom(
    (t) => (
      <div
        className={cn(
          'bg-card border border-border border-l-4 rounded-md shadow-lg px-4 py-3 min-w-[300px]',
          'animate-in fade-in slide-in-from-right-5',
          typeStyles[type],
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <p className="text-body-sm font-medium text-foreground">{opts.title}</p>
            {opts.description && (
              <p className="text-caption text-muted-foreground mt-0.5">{opts.description}</p>
            )}
          </div>
          {opts.action && (
            <button
              onClick={() => {
                opts.action!.onClick()
                sonnerToast.dismiss(t)
              }}
              className="text-caption text-accent hover:text-accent-secondary whitespace-nowrap"
            >
              {opts.action.label}
            </button>
          )}
        </div>
      </div>
    ),
    { duration: opts.duration ?? 4000 },
  )
}

export const toast = {
  success: (title: string, opts?: Omit<ToastOptions, 'title'>) =>
    showToast('success', { title, ...opts }),
  error: (title: string, opts?: Omit<ToastOptions, 'title'>) =>
    showToast('error', { title, ...opts }),
  warning: (title: string, opts?: Omit<ToastOptions, 'title'>) =>
    showToast('warning', { title, ...opts }),
  info: (title: string, opts?: Omit<ToastOptions, 'title'>) =>
    showToast('info', { title, ...opts }),
}
