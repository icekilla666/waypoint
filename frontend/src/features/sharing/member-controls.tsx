'use client';

import { UserMinus } from 'lucide-react';
import { roleNames } from '@/features/trips/trip-role';
import { Button } from '@/components/ui/button';

export function MemberControls({
  id,
  name,
  role,
  disabled,
  onChange,
  onRemove,
}: {
  id: string;
  name: string;
  role: 'EDITOR' | 'VIEWER';
  disabled: boolean;
  onChange: (role: 'EDITOR' | 'VIEWER') => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
      <label htmlFor={`member-role-${id}`} className="sr-only">
        Роль участника {name}
      </label>
      <select
        id={`member-role-${id}`}
        value={role}
        disabled={disabled}
        className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-base sm:flex-auto md:text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'EDITOR' || next === 'VIEWER') onChange(next);
        }}
      >
        <option value="EDITOR">{roleNames.EDITOR}</option>
        <option value="VIEWER">{roleNames.VIEWER}</option>
      </select>
      <Button
        variant="ghost"
        size="icon"
        className="size-11 text-destructive"
        aria-label={`Удалить участника ${name}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <UserMinus aria-hidden="true" />
      </Button>
    </div>
  );
}
