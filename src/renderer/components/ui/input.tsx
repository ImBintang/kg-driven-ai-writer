import * as React from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string
  icon?: React.ReactNode
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, icon, ...props }, ref) => {
    return (
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </span>
        )}
        <input
          type={type}
          className={cn(
            'flex h-12 w-full rounded-md border bg-transparent px-4 text-body font-serif transition-all duration-200',
            'placeholder:text-muted-foreground',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent',
            error && 'border-accent-red focus:ring-accent-red',
            !error && 'border-border',
            icon && 'pl-10',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted',
            className,
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1 text-caption text-accent-red">{error}</p>
        )}
      </div>
    )
  },
)
Input.displayName = 'Input'

export { Input }
