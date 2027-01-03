import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../bookings/schema/booking.schema';
import { HostMessagesModule } from '../host-messages/host-messages.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TripGuestsController } from './trip-guests.controller';
import { TripGuestsService } from './trip-guests.service';
import { TripShare, TripShareSchema } from './trip-share.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TripShare.name, schema: TripShareSchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
    HostMessagesModule,
    NotificationsModule,
  ],
  controllers: [TripGuestsController],
  providers: [TripGuestsService],
})
export class TripGuestsModule {}
