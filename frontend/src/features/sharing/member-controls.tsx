'use client';

import { UserMinus } from 'lucide-react';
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
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`member-role-${id}`} className="sr-only">
        Роль участника {name}
      </label>
      <select
        id={`member-role-${id}`}
        value={role}
        disabled={disabled}
        className="h-12 max-w-full rounded-xl border border-border bg-card px-3 text-xs focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'EDITOR' || next === 'VIEWER') onChange(next);
        }}
      >
        <option value="EDITOR">Editor · редактирование</option>
        <option value="VIEWER">Viewer · просмотр</option>
      </select>
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive"
        aria-label={`Удалить участника ${name}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <UserMinus aria-hidden="true" />
      </Button>
    </div>
  );
}
