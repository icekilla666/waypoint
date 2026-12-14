import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createApp } from './create-app';
import type { Environment } from './config/environment';

async function bootstrap() {
  const app = await createApp();
  const config = app.get(ConfigService<Environment, true>);
  await app.listen(config.get('API_PORT', { infer: true }), '127.0.0.1');
}

bootstrap().catch(() => {
  Logger.error('Не удалось запустить API', 'Bootstrap');
  process.exitCode = 1;
});
