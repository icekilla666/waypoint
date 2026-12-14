import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(process.env.API_PORT ?? 3001, '127.0.0.1');
}

bootstrap().catch(() => {
  Logger.error('Не удалось запустить API', 'Bootstrap');
  process.exitCode = 1;
});
