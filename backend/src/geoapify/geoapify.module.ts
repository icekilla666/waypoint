import { Module } from '@nestjs/common';
import { GeoapifyRateService } from './geoapify-rate.service';

@Module({ providers: [GeoapifyRateService], exports: [GeoapifyRateService] })
export class GeoapifyModule {}
