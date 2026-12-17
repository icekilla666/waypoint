import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TripsModule } from '../trips/trips.module';
import { InvitationsController } from './invitations.controller';
import { SharingController } from './sharing.controller';
import { SharingService } from './sharing.service';

@Module({
  imports: [AuthModule, DatabaseModule, TripsModule],
  controllers: [SharingController, InvitationsController],
  providers: [SharingService],
})
export class SharingModule {}
