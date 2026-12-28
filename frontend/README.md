# Фронтенд Waypoint

[О проекте](../README.md) · [Бэкенд](../backend/README.md)

Интерфейс построен на Next.js App Router, React и TypeScript. Пользователь может собрать маршрут по дням, увидеть его на карте и сопоставить запланированные расходы с фактическими.

## Локальный запуск

Для первого запуска [настройте окружение и базу данных](../backend/README.md#первый-запуск). Все команды выполняйте из корня репозитория.

Запустить интерфейс и API вместе

```sh
corepack pnpm dev
```

Если API уже работает, запустите только интерфейс

```sh
corepack pnpm --filter @waypoint/frontend dev
```

Откройте [Waypoint](http://127.0.0.1:3000). После изменения корневого `.env` перезапустите приложение.

## Структура

| Каталог                                | Содержимое                                                       |
| -------------------------------------- | ---------------------------------------------------------------- |
| [src/app](src/app)                     | Маршруты, страницы, общие макеты и глобальные стили              |
| [src/features](src/features)           | Компоненты, формы, запросы и схемы данных по разделам приложения |
| [src/components](src/components)       | Шапка, каркас страниц и общие компоненты                         |
| [src/components/ui](src/components/ui) | Базовые элементы интерфейса, включая кнопки и поля выбора        |
| [src/lib](src/lib)                     | Общие функции для работы с суммами и CSS-классами                |
| [test](test)                           | Тесты клиентской логики                                          |

## Как загружается путешествие

1. [Страница поездки](src/app/trips/%5Bid%5D/page.tsx) получает идентификатор из URL и передаёт его в [TripDetail](src/features/trips/trip-detail.tsx).
2. TanStack Query вызывает [getOverview](src/features/trips/overview.api.ts) для запроса `GET /api/trips/{id}/overview`. Zod проверяет структуру ответа и соответствие идентификатора поездки.
3. [TripDay](src/features/trips/trip-day.tsx) показывает план выбранного дня и карту, а [TripSidebar](src/features/trips/trip-sidebar.tsx) — бюджет и участников.

Браузер обращается к `/api` на том же домене. [Настройки Next.js](next.config.ts) перенаправляют запросы на `API_INTERNAL_URL` из корневого `.env`. По умолчанию это `http://127.0.0.1:3001`. Указывайте адрес без `/api`. Браузер отправляет cookie сессии автоматически, ключи внешних сервисов остаются на сервере.

## Проверки

Клиентские тесты можно запускать без базы данных и работающего API.

```sh
corepack pnpm --filter @waypoint/frontend lint
corepack pnpm --filter @waypoint/frontend typecheck
corepack pnpm --filter @waypoint/frontend test
corepack pnpm --filter @waypoint/frontend build
```
