import { NestFactory } from '@nestjs/core';
import type { NestApplicationOptions } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module';
import { setupSwagger } from './swagger/setup';

export async function createApp(options: NestApplicationOptions = {}) {
  const app = await NestFactory.create(AppModule, options);
  app.use(helmet());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  setupSwagger(app);
  app.enableShutdownHooks();
  return app;
}
