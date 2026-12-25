'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Link2, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { registrationSchema } from '@/features/auth/registration.schema';
import { roleNames } from '@/features/trips/trip-role';
import { tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import {
  createInvitation,
  getSharing,
  revokeInvitation,
  changeMemberRole,
  removeMember,
} from './sharing.api';
import { MemberControls } from './member-controls';
import { RemoveMemberDialog } from './remove-member-dialog';

const schema = z.object({
  email: registrationSchema.shape.email,
  role: z.enum(['EDITOR', 'VIEWER']),
});
type Values = z.infer<typeof schema>;

export function SharingView({ id }: { id: string }) {
  const client = useQueryClient();
  const [generated, setGenerated] = useState<{
    url: string;
    email: string;
  } | null>(null);
  const [copyMessage, setCopyMessage] = useState('');
  const [removing, setRemoving] = useState<{
    id: string;
    name: string;
    email: string | null;
    version: string;
  } | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', role: 'VIEWER' },
  });
  const query = useQuery({
    queryKey: tripKeys.sharing(id),
    queryFn: ({ signal }) => getSharing(id, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  async function refresh() {
    await client.cancelQueries({ queryKey: tripKeys.all });
    await client.invalidateQueries({ queryKey: tripKeys.all });
  }
  const manage = useMutation({
    mutationFn: (
      command:
        | {
            type: 'role';
            memberId: string;
            role: 'EDITOR' | 'VIEWER';
            version: string;
          }
        | { type: 'remove'; memberId: string; version: string },
    ) =>
      command.type === 'role'
        ? changeMemberRole(
            { id, updatedAt: command.version },
            command.memberId,
            command.role,
          )
        : removeMember({ id, updatedAt: command.version }, command.memberId),
    retry: false,
    async onSuccess() {
      setRemoving(null);
      setGenerated(null);
      await refresh();
    },
  });
  const create = useMutation({
    mutationFn: ({ input, version }: { input: Values; version: string }) =>
      createInvitation({ id, updatedAt: version }, input),
    gcTime: 0,
    retry: false,
    async onSuccess(result) {
      setGenerated({
        url: `${window.location.origin}/invite#${result.token}`,
        email: result.email,
      });
      setCopyMessage('');
      form.reset({ email: '', role: 'VIEWER' });
      await refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: ({
      invitationId,
      version,
    }: {
      invitationId: string;
      version: string;
    }) => revokeInvitation({ id, updatedAt: version }, invitationId),
    retry: false,
    async onSuccess() {
      setGenerated(null);
      await refresh();
    },
  });
  useTripAuthError(query.error ?? create.error ?? revoke.error ?? manage.error);
  if (query.isPending)
    return (
      <p
        role="status"
        className="mx-auto flex max-w-5xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Загружаем участников
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl">Не удалось открыть участников</h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </section>
    );
  const trip = query.data;
  const busy =
    query.isFetching ||
    create.isPending ||
    revoke.isPending ||
    manage.isPending;
  const error = create.error ?? revoke.error ?? manage.error;
  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
      <Link
        href={`/trips/${id}`}
        className="mb-3 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К путешествию
      </Link>
      <p className="mb-3 wrap-anywhere text-xs font-semibold text-primary">
        {trip.title}
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        Путешествуйте вместе
      </h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">
        Ваша роль · {roleNames[trip.role]}, в путешествии может быть до 20
        участников вместе с владельцем
      </p>
      {trip.role === 'OWNER' && (
        <section
          aria-labelledby="invite-heading"
          className="mt-6 rounded-2xl bg-card p-4 sm:mt-8 sm:p-8"
        >
          <h2 id="invite-heading" className="font-display text-2xl">
            Пригласить участника
          </h2>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            Создайте ссылку и передайте её получателю, принять приглашение можно
            с аккаунта на указанный email в течение 7 дней
          </p>
          <form
            className="mt-6"
            noValidate
            onSubmit={form.handleSubmit((input) => {
              setGenerated(null);
              create.reset();
              revoke.reset();
              manage.reset();
              create.mutate({ input, version: trip.updatedAt });
            })}
          >
            <fieldset
              disabled={busy || trip.members.length >= 20}
              className="min-w-0 space-y-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="invitation-email"
                    className="text-xs font-semibold"
                  >
                    Email получателя
                  </label>
                  <Input
                    id="invitation-email"
                    type="email"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    aria-invalid={Boolean(form.formState.errors.email)}
                    aria-describedby={
                      form.formState.errors.email
                        ? 'invitation-email-error'
                        : undefined
                    }
                    {...form.register('email')}
                  />
                  {form.formState.errors.email && (
                    <p
                      role="alert"
                      id="invitation-email-error"
                      className="text-xs text-destructive"
                    >
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="invitation-role"
                    className="text-xs font-semibold"
                  >
                    Роль
                  </label>
                  <select
                    id="invitation-role"
                    className="h-12 w-full min-w-0 rounded-xl border border-border bg-card px-3.5 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-ring"
                    {...form.register('role')}
                  >
                    <option value="VIEWER">{roleNames.VIEWER}</option>
                    <option value="EDITOR">{roleNames.EDITOR}</option>
                  </select>
                </div>
              </div>
              <p className="text-xs leading-6 text-muted-foreground">
                Новое приглашение на тот же email заменит старую ссылку
              </p>
              <Button type="submit" className="w-full sm:w-auto">
                <Link2 aria-hidden="true" />
                {create.isPending ? 'Создаём ссылку' : 'Создать ссылку'}
              </Button>
            </fieldset>
          </form>
          {generated && (
            <div className="mt-6 space-y-3 rounded-xl bg-secondary/60 p-4">
              <p
                role="status"
                className="wrap-anywhere text-xs font-semibold text-primary"
              >
                Ссылка для {generated.email} готова
              </p>
              <label htmlFor="invitation-link" className="block text-xs">
                Скопируйте ссылку сейчас, после ухода со страницы можно создать
                новую
              </label>
              <Input
                ref={linkInput}
                id="invitation-link"
                readOnly
                value={generated.url}
                onFocus={(event) => event.target.select()}
              />
              <Button
                variant="ghost"
                className="w-full px-2 sm:w-auto"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(generated.url);
                    setCopyMessage('Ссылка скопирована');
                  } catch {
                    linkInput.current?.focus();
                    linkInput.current?.select();
                    setCopyMessage('Скопируйте выделенную ссылку из поля');
                  }
                }}
              >
                <Copy aria-hidden="true" />
                Копировать ссылку
              </Button>
              {copyMessage && (
                <p role="status" className="text-xs text-primary">
                  {copyMessage}
                </p>
              )}
            </div>
          )}
        </section>
      )}
      {error && !removing && (
        <div className="mt-5 space-y-3 rounded-xl bg-destructive/5 p-4">
          <p role="alert" className="text-xs leading-6 text-destructive">
            {error.message}
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              create.reset();
              revoke.reset();
              manage.reset();
              setGenerated(null);
              void query.refetch();
            }}
          >
            Обновить участников
          </Button>
        </div>
      )}
      <section
        aria-labelledby="members-heading"
        className="mt-6 rounded-2xl bg-card p-4 sm:mt-8 sm:p-8"
      >
        <h2 id="members-heading" className="font-display text-2xl">
          Участники · {trip.members.length}
        </h2>
        <ul className="mt-5 divide-y divide-border">
          {trip.members.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-bold">{member.name}</p>
                {member.email && (
                  <p className="mt-1 wrap-anywhere text-xs text-muted-foreground">
                    {member.email}
                  </p>
                )}
              </div>
              {trip.role === 'OWNER' && member.role !== 'OWNER' ? (
                <MemberControls
                  id={member.id}
                  name={member.name}
                  role={member.role}
                  disabled={busy}
                  onChange={(role) => {
                    create.reset();
                    revoke.reset();
                    manage.reset();
                    manage.mutate({
                      type: 'role',
                      memberId: member.id,
                      role,
                      version: trip.updatedAt,
                    });
                  }}
                  onRemove={() => {
                    create.reset();
                    revoke.reset();
                    manage.reset();
                    setRemoving({
                      id: member.id,
                      name: member.name,
                      email: member.email,
                      version: trip.updatedAt,
                    });
                  }}
                />
              ) : (
                <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-semibold text-primary">
                  {roleNames[member.role]}
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-5 border-t border-border pt-4 text-xs leading-6 text-muted-foreground">
          Владелец управляет доступом, редактор меняет планы и расходы,
          наблюдатель может только просматривать поездку
        </p>
      </section>
      {trip.role === 'OWNER' && (
        <section
          aria-labelledby="pending-heading"
          className="mt-6 rounded-2xl bg-card p-4 sm:mt-8 sm:p-8"
        >
          <h2 id="pending-heading" className="font-display text-2xl">
            Ожидают присоединения
          </h2>
          {trip.invitations.length ? (
            <ul className="mt-5 divide-y divide-border">
              {trip.invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-semibold">
                      {invitation.email}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-muted-foreground">
                      {roleNames[invitation.role]} · до{' '}
                      {new Intl.DateTimeFormat('ru-RU', {
                        day: 'numeric',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                        .format(new Date(invitation.expiresAt))
                        .replaceAll('.', '')}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      create.reset();
                      revoke.reset();
                      manage.reset();
                      revoke.mutate({
                        invitationId: invitation.id,
                        version: trip.updatedAt,
                      });
                    }}
                  >
                    Отозвать ссылку
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              Действующих приглашений пока нет
            </p>
          )}
        </section>
      )}
      {manage.isPending && !removing && (
        <p role="status" className="mt-4 text-xs text-muted-foreground">
          Обновляем доступ участника
        </p>
      )}
      {manage.isSuccess && (
        <p role="status" className="mt-4 text-xs text-primary">
          {manage.variables.type === 'role'
            ? 'Роль участника изменена'
            : 'Доступ участника отозван'}
        </p>
      )}
      {removing && (
        <RemoveMemberDialog
          name={removing.name}
          email={removing.email}
          pending={manage.isPending}
          error={manage.error}
          onClose={() => {
            setRemoving(null);
            manage.reset();
          }}
          onReload={() => {
            setRemoving(null);
            manage.reset();
            setGenerated(null);
            void query.refetch();
          }}
          onConfirm={() =>
            manage.mutate({
              type: 'remove',
              memberId: removing.id,
              version: removing.version,
            })
          }
        />
      )}
    </section>
  );
}
