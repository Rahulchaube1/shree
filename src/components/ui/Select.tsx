import { cn } from '@/lib/utils';
import { Loader2, ChevronDown } from '@/components/brand/Icons';
import { SelectHTMLAttributes, forwardRef } from 'react';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: any; label: string; disabled?: boolean }[];
  loading?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, options, loading = false, disabled, ...restProps }, ref) => {
    return (
      <div
        className={cn(
          'relative inline-flex w-full items-center',
          disabled && 'opacity-60',
        )}
      >
        <select
          {...restProps}
          ref={ref}
          disabled={disabled || loading}
          className={cn(
            'bg-light-primary dark:bg-[#212121] px-3.5 py-2.5 flex items-center overflow-hidden border border-light-200 dark:border-dark-200 text-pplx-ink dark:text-pplx-offwhite rounded-lg appearance-none w-full pr-10 text-[13px] focus:outline-none focus:border-pplx-teal dark:focus:border-pplx-cyan transition-colors',
            className,
          )}
        >
          {options.map(({ label, value, disabled: optionDisabled }) => (
            <option
              key={value}
              value={value}
              disabled={optionDisabled}
              className="bg-white dark:bg-[#303030] text-pplx-ink dark:text-pplx-offwhite"
            >
              {label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 flex h-4 w-4 items-center justify-center text-pplx-muted-light dark:text-pplx-muted-dark">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-pplx-teal dark:text-pplx-cyan" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </div>
    );
  },
);

Select.displayName = 'Select';

export default Select;
