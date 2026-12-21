import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HallBooking, HallBookingSchema } from './hall-booking.schema';
import { HallBookingsController } from './hall-bookings.controller';
import { HallBookingsService } from './hall-bookings.service';
import { Property, PropertySchema } from '../properties/schemas/property.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';

/** Booking salles de fête by date and slot (stays keep their own, night-based bookings) */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HallBooking.name, schema: HallBookingSchema },
      { name: Property.name, schema: PropertySchema },
    ]),
    NotificationsModule,
    // The owner's share is held in their wallet, then released after the event
    forwardRef(() => PaymentsModule),
  ],
  controllers: [HallBookingsController],
  providers: [HallBookingsService],
  exports: [HallBookingsService],
})
export class HallBookingsModule {}
