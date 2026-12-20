import type { ReactNode } from 'react';

export function SourceCredits({ children }: { children: ReactNode }) {
  return (
    <details className="mt-5 text-[10px] leading-5 text-muted-foreground">
      <summary className="w-fit cursor-pointer rounded py-1 underline decoration-border underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
        Источники и права
      </summary>
      <div className="mt-2 max-w-prose space-y-2 break-words [&_a]:underline [&_a]:underline-offset-2">
        {children}
      </div>
    </details>
  );
}
