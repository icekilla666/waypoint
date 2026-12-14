'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Check, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import {
  RegistrationError,
  registerUser,
  type RegisteredUser,
} from './registration.api';
import {
  registrationSchema,
  type RegistrationInput,
} from './registration.schema';

export function RegistrationForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [registeredUser, setRegisteredUser] = useState<RegisteredUser | null>(
    null,
  );
  const successHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (registeredUser) successHeading.current?.focus();
  }, [registeredUser]);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors },
  } = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const mutation = useMutation({
    mutationFn: registerUser,
    gcTime: 0,
    retry: false,
    onSuccess(user) {
      setRegisteredUser(user);
      resetField('password');
      setShowPassword(false);
      mutation.reset();
    },
    onError(error) {
      if (error instanceof RegistrationError && error.field) {
        setError(
          error.field,
          { message: error.message },
          { shouldFocus: true },
        );
      } else {
        setError('root', {
          message:
            error instanceof RegistrationError
              ? error.message
              : 'Не удалось создать аккаунт, попробуйте позже',
        });
      }
    },
  });

  if (registeredUser) {
    return (
      <div className="py-10 text-center" role="status">
        <span className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
          <Check className="size-7" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <h1
          ref={successHeading}
          tabIndex={-1}
          className="font-display text-4xl tracking-tight outline-none"
        >
          Аккаунт создан
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          Рады знакомству, {registeredUser.name}
        </p>
        <p className="mt-2 break-all text-sm text-muted-foreground">
          {registeredUser.email}
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
        Начало нового пути
      </p>
      <h1 className="font-display text-[2.4rem] leading-tight tracking-[-0.03em] sm:text-[2.75rem]">
        Создать аккаунт
      </h1>
      <p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">
        Первый шаг к вашим будущим путешествиям
      </p>
      <form
        noValidate
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        aria-busy={mutation.isPending}
      >
        <fieldset disabled={mutation.isPending} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="name" className="text-xs font-semibold">
              Имя
            </label>
            <Input
              id="name"
              autoComplete="given-name"
              placeholder="Как к вам обращаться"
              maxLength={80}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'name-error' : undefined}
              {...register('name')}
            />
            {errors.name && (
              <p
                id="name-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.name.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="email" className="text-xs font-semibold">
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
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
                autoComplete="new-password"
                placeholder="Не менее 12 символов"
                maxLength={128}
                className="pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'password-error' : 'password-hint'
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
            {errors.password ? (
              <p
                id="password-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.password.message}
              </p>
            ) : (
              <p
                id="password-hint"
                className="text-[11px] leading-5 text-muted-foreground"
              >
                От 12 до 128 символов, пробелы тоже можно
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
          <Button type="submit" className="mt-2 w-full">
            {mutation.isPending ? (
              <>
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Создаём аккаунт
              </>
            ) : (
              <>
                Создать аккаунт
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </fieldset>
      </form>
    </>
  );
}
