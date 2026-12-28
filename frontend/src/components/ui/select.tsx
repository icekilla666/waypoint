import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

type SelectProps = ComponentProps<'select'> & {
  wrapperClassName?: string;
};

export function Select({ className, wrapperClassName, ...props }: SelectProps) {
  return (
    <span className={cn('relative block min-w-0', wrapperClassName)}>
      <select
        data-slot="select"
        className={cn(
          'peer block h-12 w-full min-w-0 appearance-none truncate rounded-xl border border-border bg-card pr-10 pl-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 md:text-sm forced-colors:appearance-auto',
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 peer-disabled:opacity-60 forced-colors:hidden"
      />
    </span>
  );
}
