'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthError, currentUserKey, updateProfile } from './auth.api';
import { registrationSchema } from './registration.schema';

const profileSchema = registrationSchema.pick({ name: true });

export function ProfileForm({
  name,
  onCancel,
  onSaved,
}: {
  name: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<{ name: string }>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name },
  });
  const mutation = useMutation({
    mutationFn: updateProfile,
    retry: false,
    onSuccess(user) {
      queryClient.setQueryData(currentUserKey, user);
      onSaved();
    },
    onError(error) {
      if (error instanceof AuthError && error.status === 401) {
        queryClient.clear();
        router.replace('/login');
        return;
      }
      setError('root', {
        message:
          error instanceof AuthError
            ? error.message
            : 'Не удалось сохранить профиль, попробуйте позже',
      });
    },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      aria-busy={mutation.isPending}
      className="mb-8 rounded-xl bg-background p-4 sm:p-5"
    >
      <fieldset disabled={mutation.isPending} className="space-y-3">
        <label htmlFor="profile-name" className="text-xs font-semibold">
          Имя
        </label>
        <Input
          id="profile-name"
          autoComplete="given-name"
          maxLength={80}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'profile-name-error' : undefined}
          {...register('name')}
        />
        {errors.name && (
          <p
            id="profile-name-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {errors.name.message}
          </p>
        )}
        {errors.root && (
          <p role="alert" className="text-xs text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" disabled={!isDirty || mutation.isPending}>
            {mutation.isPending && (
              <LoaderCircle
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            {mutation.isPending ? 'Сохраняем' : 'Сохранить'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
