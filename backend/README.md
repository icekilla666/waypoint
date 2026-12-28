# Бэкенд Waypoint

[О проекте](../README.md) · [Фронтенд](../frontend/README.md)

API на NestJS и TypeScript хранит поездки в PostgreSQL, проверяет права участников и получает данные о городах, местах и маршрутах из внешних сервисов.

## Первый запуск

Понадобятся Node.js 24 (минимум 24.14.0), Corepack и PostgreSQL. Версия pnpm закреплена в [package.json](../package.json). Все команды выполняйте из корня репозитория.

```sh
corepack pnpm install --frozen-lockfile
cp -n .env.example .env
```

Заполните корневой `.env` по [шаблону](../.env.example). Команда `cp -n` сохраняет существующий файл. После изменения настроек перезапустите приложение.

| Переменная            | Назначение                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | Строка подключения к локальной базе разработки                                                                      |
| `JWT_SECRET`          | Случайный секрет для подписи токенов длиной от 32 символов. Сгенерировать его можно командой `openssl rand -hex 32` |
| `NODE_ENV`            | Для локальной разработки используйте `development`                                                                  |
| `API_PORT`            | Порт API, по умолчанию `3001`                                                                                       |
| `API_INTERNAL_URL`    | Адрес API для прокси фронтенда, по умолчанию `http://127.0.0.1:3001`                                                |
| `WEB_ORIGIN`          | Адрес сайта для проверки запросов на изменение данных, по умолчанию `http://127.0.0.1:3000`                         |
| `GEOAPIFY_API_KEY`    | Поиск городов, карты и построение маршрутов                                                                         |
| `OPENTRIPMAP_API_KEY` | Поиск достопримечательностей                                                                                        |

Ключи внешних сервисов можно пропустить при первом запуске. Для работы соответствующих функций добавьте их в `.env`.

### База данных

Если PostgreSQL уже работает, укажите в `DATABASE_URL` адрес базы разработки и пропустите запуск Docker Compose.

Чтобы поднять PostgreSQL через [Docker Compose](../compose.local.yaml), проверьте, что порт свободен (по умолчанию `55432`) и что `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` и `POSTGRES_PORT` соответствуют `DATABASE_URL`.

```sh
docker compose -f compose.local.yaml up -d --wait db
```

### Запуск приложения

Когда база доступна, сгенерируйте клиент Prisma, примените миграции и запустите оба приложения

```sh
corepack pnpm db:generate
corepack pnpm db:deploy
corepack pnpm dev
```

Откройте [Waypoint](http://127.0.0.1:3000). Базовый адрес API — `http://127.0.0.1:3001/api`. Для запуска только сервера используйте `corepack pnpm --filter @waypoint/backend dev`.

## Swagger и авторизация

Откройте [Swagger UI](http://127.0.0.1:3000/api/docs) через фронтенд, чтобы запросы на изменение данных прошли проверку `Origin`. Рядом доступна [схема OpenAPI](http://127.0.0.1:3000/api/docs-json). В режиме `production` оба адреса отключены.

1. В Swagger выберите **Try it out** для `POST /api/auth/register` или войдите через `POST /api/auth/login`.
2. Выполните `GET /api/auth/me`. Браузер автоматически отправит HttpOnly cookie `waypoint_session`. Сервер проверит JWT и активную сессию в базе.
3. Чтобы завершить сессию, выполните `POST /api/auth/logout`.

Права владельца, редактора и наблюдателя проверяет сервер. Для операций с версией поездки передавайте `updatedAt` из последнего ответа. При конфликте версий (`409`) заново загрузите поездку и сверьте изменения перед повторной отправкой.

## Изменения схемы

После правки [схемы Prisma](prisma/schema.prisma) создайте миграцию в базе разработки и обновите клиент

```sh
corepack pnpm db:migrate --name change_name
corepack pnpm db:generate
```

Замените `change_name` на краткое описание изменения. Сохраните [миграцию](prisma/migrations) вместе со схемой. Для применения уже готовых миграций используйте `corepack pnpm db:deploy`.

## Интеграционные тесты

[Тесты](test) записывают и удаляют данные. Подготовьте отдельную тестовую базу и задайте `TEST_DATABASE_URL` в текущем терминале. Тесты не загружают эту переменную из корневого `.env`.

Пример для существующей базы `waypoint_registration_test` на порту `55433`. Подставьте свои параметры подключения и проверьте имя базы перед миграциями.

```sh
export TEST_DATABASE_URL='postgresql://waypoint_test@127.0.0.1:55433/waypoint_registration_test'
psql "$TEST_DATABASE_URL" -c 'SELECT current_database(), current_user'
```

Убедитесь, что подключились к тестовой базе. Примените к ней миграции и запустите тесты всех пакетов

```sh
DATABASE_URL="${TEST_DATABASE_URL:?Укажите TEST_DATABASE_URL}" corepack pnpm db:deploy
corepack pnpm test
```
