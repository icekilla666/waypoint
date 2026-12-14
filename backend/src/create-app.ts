import { NestFactory } from '@nestjs/core';
import type { NestApplicationOptions } from '@nestjs/common';
import helmet from 'helmet';

import { AppModule } from './app.module';

export async function createApp(options: NestApplicationOptions = {}) {
  const app = await NestFactory.create(AppModule, options);
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  return app;
}
