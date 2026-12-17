'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { AuthSwitchLink } from './auth-switch-link';
import { authReturnPath } from '@/features/sharing/invitation-link';
import { Input } from '@/components/ui/input';
import { AuthError, currentUserKey, login } from './auth.api';
import { registrationSchema } from './registration.schema';

const loginSchema = registrationSchema.pick({ email: true, password: true });

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors },
  } = useForm<{ email: string; password: string }>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const mutation = useMutation({
    mutationFn: login,
    gcTime: 0,
    retry: false,
    onSuccess(user) {
      resetField('password');
      queryClient.clear();
      queryClient.setQueryData(currentUserKey, user);
      router.replace(
        authReturnPath(window.location.search, window.location.hash),
      );
    },
    onError(error) {
      setError('root', {
        message:
          error instanceof AuthError
            ? error.message
            : 'Не удалось войти, попробуйте позже',
      });
    },
  });

  return (
    <>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
        Продолжим путь
      </p>
      <h1 className="font-display text-[2.4rem] leading-tight tracking-[-0.03em] sm:text-[2.75rem]">
        С возвращением
      </h1>
      <p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">
        Войдите в свой аккаунт Waypoint
      </p>
      <form
        noValidate
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        aria-busy={mutation.isPending}
      >
        <fieldset
          disabled={mutation.isPending || mutation.isSuccess}
          className="space-y-5"
        >
          <div className="space-y-2">
            <label htmlFor="email" className="text-xs font-semibold">
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <p
                id="email-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-xs font-semibold">
              Пароль
            </label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                maxLength={128}
                className="pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'password-error' : undefined
                }
                {...register('password')}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1"
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
              </Button>
            </div>
            {errors.password && (
              <p
                id="password-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.password.message}
              </p>
            )}
          </div>
          {errors.root && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/5 px-4 py-3 text-xs leading-5 text-destructive"
            >
              {errors.root.message}
            </p>
          )}
          <Button type="submit" className="w-full">
            {mutation.isPending || mutation.isSuccess ? (
              <>
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Входим
              </>
            ) : (
              <>
                Войти
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </fieldset>
      </form>
      <p className="mt-7 text-center text-xs text-muted-foreground">
        Нет аккаунта{' '}
        <AuthSwitchLink
          href="/register"
          className="ml-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          Зарегистрироваться
        </AuthSwitchLink>
      </p>
    </>
  );
}
