'use client';

import { UserMinus } from 'lucide-react';
import { roleNames } from '@/features/trips/trip-role';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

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
      <Select
        id={`member-role-${id}`}
        value={role}
        disabled={disabled}
        wrapperClassName="flex-1 sm:flex-auto"
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'EDITOR' || next === 'VIEWER') onChange(next);
        }}
      >
        <option value="EDITOR">{roleNames.EDITOR}</option>
        <option value="VIEWER">{roleNames.VIEWER}</option>
      </Select>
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
