import { Module } from '@nestjs/common';
import {
  AdmissionCardsController,
  RegistrationsController,
  SeatingController,
} from './registration.controller';
import { RegistrationService } from './registration.service';

@Module({
  controllers: [
    RegistrationsController,
    AdmissionCardsController,
    SeatingController,
  ],
  providers: [RegistrationService],
  exports: [RegistrationService],
})
export class RegistrationModule {}
