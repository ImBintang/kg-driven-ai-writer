import * as React from 'react'
import { cn } from '@/lib/utils'

interface SelectOption {
  value: string
  label: string
}

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  error?: string
  allowCustom?: boolean
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, options, value, onChange, placeholder, error, allowCustom, disabled, ...props }, ref) => {
    return (
      <div>
        <select
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={cn(
            'flex h-12 w-full rounded-md border bg-transparent px-4 text-body font-serif transition-all duration-200 appearance-none',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent',
            error ? 'border-accent-red' : 'border-border',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted',
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>{placeholder}</option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        {error && (
          <p className="mt-1 text-caption text-accent-red">{error}</p>
        )}
      </div>
    )
  },
)
Select.displayName = 'Select'

export { Select }
