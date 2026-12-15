import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { DatabaseModule } from '../database/database.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { Environment } from '../config/environment';
import { SessionGuard } from './session.guard';
import { SessionService } from './session.service';
import { SameOriginGuard } from './same-origin.guard';
import { SESSION_TTL_SECONDS } from './session.constants';

@Module({
  imports: [
    DatabaseModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          issuer: 'waypoint',
          audience: 'waypoint-web',
          expiresIn: SESSION_TTL_SECONDS,
        },
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: 'waypoint',
          audience: 'waypoint-web',
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionService, SessionGuard, SameOriginGuard],
  exports: [SessionGuard, SessionService, SameOriginGuard],
})
export class AuthModule {}
