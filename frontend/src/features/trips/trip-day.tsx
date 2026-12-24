import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Map as MapIcon,
  Plus,
  Pencil,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ActivityDialog,
  type ActivityEditor,
} from '@/features/itinerary/activity-dialog';
import { canEditTrip } from './trip-role';
import { TripDayMap } from './trip-day-map';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/features/maps/route-format';
import type { OverviewActivity, TripOverview } from './overview.api';
import { dateAt, dayOffset, dayWindow } from './trip-dates';

const shortDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const longDate = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

function Thumbnail({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative grid size-11 shrink-0 sm:size-14 place-items-center overflow-hidden rounded-xl bg-secondary text-primary">
      {url && !failed ? (
        <Image
          fill
          unoptimized
          className="object-cover"
          src={url}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        <CalendarDays aria-hidden="true" className="size-5" />
      )}
    </span>
  );
}

export function TripDay({
  trip,
  date,
  activities,
  selectDay,
  onReload,
}: {
  trip: TripOverview;
  date: string;
  activities: OverviewActivity[];
  selectDay: (date: string) => void;
  onReload: () => void;
}) {
  const { startDate, endDate } = trip;
  const [editor, setEditor] = useState<ActivityEditor | null>(null);
  const editable = canEditTrip(trip.role);
  function open(activity?: OverviewActivity) {
    setEditor({ date, version: trip.updatedAt, activity });
  }
  const [selection, setSelection] = useState<{
    date: string;
    id: string | null;
    revision: number;
  }>({ date, id: null, revision: 0 });
  const focus = useMemo(
    () => ({
      id: selection.date === date ? selection.id : null,
      revision: selection.revision,
    }),
    [date, selection],
  );
  function selectPoint(id: string | null) {
    setSelection((previous) => ({ date, id, revision: previous.revision + 1 }));
  }
  const index = dayOffset(startDate, date);
  const mobileDays = dayWindow(startDate, endDate, date, 3);
  const multipleDays = startDate !== endDate;
  return (
    <section
      aria-label="План поездки"
      id="day-plan"
      className="grid min-w-0 scroll-mt-4 grid-cols-1 gap-4 rounded-3xl bg-card p-4 shadow-[0_3px_16px_#222b260a] sm:p-5 md:grid-cols-2 lg:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1.1fr)]"
    >
      <div className="min-w-0 md:col-span-2 lg:col-span-1 lg:border-r lg:pr-4">
        <div className="flex flex-wrap items-center justify-between gap-2 lg:block">
          <h2 className="text-lg font-extrabold">План поездки</h2>
          {multipleDays && (
            <input
              type="date"
              aria-label="Выбрать день поездки"
              min={startDate}
              max={endDate}
              value={date}
              onChange={(event) => {
                if (event.target.validity.valid && event.target.value)
                  selectDay(event.target.value);
              }}
              className="h-11 max-w-full min-w-0 rounded-xl bg-secondary/60 px-2 text-base font-semibold text-primary focus-visible:outline-ring md:text-sm lg:mt-3 lg:w-full"
            />
          )}
        </div>
        {multipleDays && (
          <div
            role="group"
            aria-label="Дни поездки"
            className="mt-3 flex gap-1 lg:mt-4 lg:flex-col"
          >
            {dayWindow(startDate, endDate, date).map((day) => (
              <button
                type="button"
                key={day.date}
                aria-current={day.date === date ? 'date' : undefined}
                onClick={() => selectDay(day.date)}
                className={`min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-bold hover:bg-secondary aria-[current=date]:bg-primary aria-[current=date]:text-white sm:flex lg:min-h-12 lg:flex-row lg:justify-between lg:px-2.5 ${mobileDays.some((item) => item.date === day.date) ? 'flex' : 'hidden'}`}
              >
                День {day.number}
                <span className="text-[11px] font-medium">
                  {shortDate.format(new Date(day.date)).replaceAll('.', '')}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-1">
          <div aria-live="polite">
            <h3 className="text-xl font-extrabold">День {index + 1}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {longDate.format(new Date(date))}
            </p>
          </div>
          <a
            href="#trip-day-map"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-secondary/60 px-3 text-sm font-bold text-primary md:hidden"
          >
            <MapIcon className="size-4" aria-hidden="true" />
            Карта
          </a>
          {multipleDays && (
            <div className="hidden gap-1 md:flex">
              <Button
                size="icon"
                variant="ghost"
                disabled={date === startDate}
                onClick={() => selectDay(dateAt(date, -1))}
                aria-label="Предыдущий день"
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={date === endDate}
                onClick={() => selectDay(dateAt(date, 1))}
                aria-label="Следующий день"
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
        {activities.length ? (
          <ol
            className="mt-3 max-h-[clamp(16rem,52svh,28rem)] divide-y divide-border/60 overflow-y-auto md:max-h-[28rem]"
            key={date}
          >
            {activities.map((item, i) => (
              <li key={item.id} className="relative flex gap-2 py-3 sm:gap-3">
                {item.place ? (
                  <button
                    type="button"
                    aria-label={'Показать на карте · ' + item.title}
                    aria-pressed={focus.id === item.id}
                    className="relative grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white after:absolute after:-inset-1.5 aria-pressed:ring-2 aria-pressed:ring-accent aria-pressed:ring-inset"
                    onClick={() => {
                      selectPoint(item.id);
                      document
                        .getElementById('trip-day-map')
                        ?.scrollIntoView({ block: 'nearest' });
                    }}
                  >
                    {i + 1}
                  </button>
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-primary">
                    {i + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  {(item.startTime || item.durationMinutes) && (
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                      {[
                        item.startTime,
                        item.durationMinutes &&
                          formatDuration(item.durationMinutes * 60),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  <div className="flex items-center gap-2 sm:gap-3">
                    {item.place && (
                      <Thumbnail
                        key={item.place.image?.url}
                        url={item.place.image?.url}
                      />
                    )}
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold wrap-anywhere">
                        {item.place ? (
                          <Link
                            prefetch={false}
                            href={'/places/' + item.place.id}
                            className="hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          item.title
                        )}
                      </h4>
                      {item.place && item.place.name !== item.title && (
                        <p className="text-xs wrap-anywhere text-muted-foreground">
                          {item.place.name}
                        </p>
                      )}
                      {!item.place && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Вне маршрута
                        </p>
                      )}
                    </div>
                  </div>
                  {item.notes && (
                    <details className="mt-2 text-xs text-muted-foreground">
                      <summary className="cursor-pointer">Заметка</summary>
                      <p className="mt-2 leading-5 whitespace-pre-wrap wrap-anywhere">
                        {item.notes}
                      </p>
                    </details>
                  )}
                </div>
                {editable && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Изменить · ' + item.title}
                    onClick={() => open(item)}
                    className="size-11 text-primary"
                  >
                    <Pencil aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <div className="my-5 rounded-2xl bg-background px-3 py-8 text-center">
            <p className="text-sm font-bold">На этот день планов пока нет</p>
            <Link
              className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline"
              href={'/trips/' + trip.id + '/places'}
            >
              <MapPin className="size-4" aria-hidden="true" /> Найти места
            </Link>
          </div>
        )}
        {editable &&
          (trip.activities.length < 500 ? (
            <Button
              className="mt-4 w-full bg-secondary px-2 text-primary hover:bg-primary hover:text-white"
              onClick={() => open()}
            >
              <Plus aria-hidden="true" /> Добавить мероприятие
            </Button>
          ) : (
            <p role="status" className="mt-5 text-xs text-muted-foreground">
              Достигнут лимит в 500 мероприятий
            </p>
          ))}
        {editor && editable && (
          <ActivityDialog
            trip={trip}
            editor={editor}
            onClose={() => setEditor(null)}
            onReload={onReload}
            onSaved={selectDay}
          />
        )}
      </div>
      <TripDayMap
        trip={trip}
        date={date}
        activities={activities}
        focus={focus}
        onSelect={selectPoint}
        onReload={onReload}
      />
    </section>
  );
}
