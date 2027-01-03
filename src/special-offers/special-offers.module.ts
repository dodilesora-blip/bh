import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../bookings/schema/booking.schema';
import { BookingsModule } from '../bookings/bookings.module';
import { ChatModule } from '../chat/chat.module';
import { User, UserSchema } from '../users/schemas/user.schema';
import { SpecialOffer, SpecialOfferSchema } from './special-offer.schema';
import { SpecialOffersController } from './special-offers.controller';
import { SpecialOffersService } from './special-offers.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SpecialOffer.name, schema: SpecialOfferSchema },
      { name: Booking.name, schema: BookingSchema },
      { name: User.name, schema: UserSchema },
    ]),
    BookingsModule,
    ChatModule,
  ],
  controllers: [SpecialOffersController],
  providers: [SpecialOffersService],
})
export class SpecialOffersModule {}
