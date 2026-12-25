import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentBuilder,
  SwaggerModule,
  type OperationObject,
  type ParameterObject,
  type ResponseObject,
  type SchemaObject,
} from '@nestjs/swagger';
import { z } from 'zod';

import { registrationSchema } from '../auth/registration.schema';
import { SESSION_COOKIE } from '../auth/session.constants';
import type { Environment } from '../config/environment';
import { tileSchema } from '../maps/map.schema';
import { placeSearchSchema, providerIdSchema } from '../places/place.schema';
import { tripSchema } from '../trips/trip.schema';
import { errors, operations } from './operations';
import { responses } from './responses';

const versionDescription = 'Версия поездки из последнего ответа сервера в UTC';
const pathFields: Record<string, z.ZodType> = {
  ...tileSchema.shape,
  date: z.iso.date(),
  providerId: providerIdSchema.describe(
    'Идентификатор из результатов поиска мест',
  ),
};

function schema(
  model: z.ZodType,
  io: 'input' | 'output' = 'input',
): SchemaObject {
  return z.toJSONSchema(model, {
    target: 'openapi-3.0',
    io,
    override({ zodSchema, jsonSchema: value }) {
      if (value.format) delete value.pattern;
      if (zodSchema === tripSchema.shape.cityIds) value.uniqueItems = true;
      if (zodSchema === placeSearchSchema.shape.query) {
        value.description = 'Оставьте пустым или введите от 3 символов';
        value.pattern = '^$|^.{3,}$';
      }
      if (zodSchema === registrationSchema.shape.email) {
        value.format = 'email';
        value.maxLength = 254;
      }
      if (zodSchema === registrationSchema.shape.password) {
        value.format = 'password';
        value.writeOnly = true;
      }
    },
  }) as SchemaObject;
}

function parameters(path: string, query?: z.ZodObject) {
  const params: ParameterObject[] = [];
  for (const [, name] of path.matchAll(/\{(\w+)\}/g)) {
    if (!name) continue;
    params.push({
      name,
      in: 'path',
      required: true,
      schema: schema(pathFields[name] ?? z.uuidv4()),
    });
  }
  if (query) {
    const { properties, required } = schema(query);
    for (const [name, field] of Object.entries(properties ?? {})) {
      params.push({
        name,
        in: 'query',
        required: required?.includes(name) ?? false,
        schema: field,
        description: name === 'updatedAt' ? versionDescription : undefined,
      });
    }
  }
  return params;
}

function json(name: keyof typeof responses) {
  return {
    'application/json': { schema: { $ref: '#/components/schemas/' + name } },
  };
}

function describe(operation: OperationObject, path: string, method: string) {
  const spec = operations[operation.operationId ?? ''];
  if (!spec) return;
  operation.tags = [spec.tag];
  operation.summary = spec.summary;
  operation.description = spec.description;
  operation.security = spec.public ? [] : [{ session: [] }];
  operation.parameters = parameters(path, spec.query);

  const statuses = new Set(spec.errors);
  if (!spec.public) statuses.add(401);
  if (method !== 'get') statuses.add(403);
  if (path.includes('{')) statuses.add(404);
  if (spec.body || spec.query) statuses.add(400);
  if (
    spec.body?.shape.updatedAt ||
    spec.query?.shape.updatedAt ||
    spec.conflict
  )
    statuses.add(409);
  statuses.add(503);

  if (spec.body) {
    const input = schema(spec.body);
    const updatedAt = input.properties?.updatedAt;
    if (updatedAt && !('$ref' in updatedAt))
      updatedAt.description = versionDescription;
    operation.requestBody = {
      required: true,
      content: { 'application/json': { schema: input } },
    };
  }

  const success: ResponseObject = { description: 'Запрос выполнен' };
  if (spec.result === 'png') {
    success.description = 'Фрагмент карты';
    success.content = {
      'image/png': { schema: { type: 'string', format: 'binary' } },
    };
  } else if (spec.result) {
    success.content = json(spec.result);
  } else {
    success.description = 'Запрос выполнен без тела ответа';
  }
  if (spec.cookie)
    success.headers = {
      'Set-Cookie': { description: spec.cookie, schema: { type: 'string' } },
    };
  const status = Object.keys(operation.responses).find((code) =>
    code.startsWith('2'),
  );
  if (status) operation.responses[status] = success;
  for (const code of statuses) {
    let description = errors[code];
    if (code === 401 && spec.public) description = 'Неверный email или пароль';
    if (code === 409 && spec.conflict) description = spec.conflict;
    operation.responses[code] = { description, content: json('ApiError') };
  }
}

function createDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Waypoint API')
    .setVersion('0.1.0')
    .setDescription(
      [
        'Откройте **/api/docs** на сайте Waypoint и выполните **POST /api/auth/login** через Try it out. Браузер сохранит HttpOnly cookie и отправит её автоматически. Запросы на изменение принимаются только с адреса сайта.',
        'Владелец управляет доступом и удаляет поездку. Редактор может менять поездку, план и расходы. Наблюдатель может их просматривать.',
        'Для изменений передавайте актуальный **updatedAt** поездки. При конфликте версий (409) заново загрузите поездку. Денежные суммы передаются строками в валюте поездки.',
        '[Скачать схему OpenAPI](/api/docs-json)',
      ].join('\n\n'),
    )
    .addCookieAuth(
      SESSION_COOKIE,
      {
        type: 'apiKey',
        in: 'cookie',
        description:
          'Войдите через POST /api/auth/login. Вводить токен вручную не нужно',
      },
      'session',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  document.components = {
    ...document.components,
    schemas: Object.fromEntries(
      Object.entries(responses).map(([name, model]) => [
        name,
        schema(model, 'output'),
      ]),
    ),
  };
  for (const [path, methods] of Object.entries(document.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = methods[method];
      if (operation) describe(operation, path, method);
    }
  }
  return document;
}

export function setupSwagger(app: INestApplication) {
  const config = app.get(ConfigService<Environment, true>);
  if (config.get('NODE_ENV', { infer: true }) === 'production') return;
  SwaggerModule.setup('docs', app, () => createDocument(app), {
    useGlobalPrefix: true,
    raw: ['json'],
    customSiteTitle: 'Waypoint — API',
    customCss: `
      body { background: #f7f7f2 }
      .swagger-ui .topbar { background: #315c4c }
      .swagger-ui .info .title, .swagger-ui .opblock-tag { color: #315c4c }
      .swagger-ui .opblock-tag:hover { background: #e3ede6 }
      .swagger-ui .opblock, .swagger-ui input, .swagger-ui textarea { border-radius: 10px }
      .swagger-ui .info { margin: 32px 0 }
      .swagger-ui .info p { line-height: 1.6; color: #222b26 }
    `,
    swaggerOptions: {
      docExpansion: 'none',
      deepLinking: true,
      filter: true,
      defaultModelsExpandDepth: -1,
      validatorUrl: null,
    },
  });
}
