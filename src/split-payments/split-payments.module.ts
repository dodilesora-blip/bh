import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SplitPaymentsService } from './split-payments.service';
import { SplitPaymentsController } from './split-payments.controller';
import { SplitPayment, SplitPaymentSchema } from './schemas/split-payment.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { DigitalLease, DigitalLeaseSchema } from '../digital-lease/schemas/digital-lease.schema';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SplitPayment.name, schema: SplitPaymentSchema },
      { name: User.name, schema: UserSchema },
      { name: DigitalLease.name, schema: DigitalLeaseSchema },
    ]),
    NotificationsModule,
  ],
  controllers: [SplitPaymentsController],
  providers: [SplitPaymentsService],
  exports: [SplitPaymentsService],
})
export class SplitPaymentsModule {}