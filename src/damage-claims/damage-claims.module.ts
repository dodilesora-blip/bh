import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../bookings/schema/booking.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { DamageClaim, DamageClaimSchema } from './damage-claim.schema';
import { DamageClaimsController } from './damage-claims.controller';
import { DamageClaimsService } from './damage-claims.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: DamageClaim.name, schema: DamageClaimSchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
    NotificationsModule,
  ],
  controllers: [DamageClaimsController],
  providers: [DamageClaimsService],
  exports: [DamageClaimsService],
})
export class DamageClaimsModule {}
