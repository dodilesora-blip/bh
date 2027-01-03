import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type TripShareDocument = TripShare & Document;

/** The people travelling with whoever booked: they see the trip, never the money. */
@Schema({ collection: 'trip_shares', timestamps: true })
export class TripShare {
  @Prop({ type: Types.ObjectId, ref: 'Booking', required: true, unique: true })
  bookingId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId: Types.ObjectId;

  /** What they type to join. Missing = nobody new can join. */
  @Prop({ type: String })
  code?: string;

  @Prop({ type: [{ userId: { type: Types.ObjectId, ref: 'User' }, joinedAt: Date }], _id: false, default: [] })
  people: { userId: Types.ObjectId; joinedAt: Date }[];

  createdAt: Date;
  updatedAt: Date;
}

export const TripShareSchema = SchemaFactory.createForClass(TripShare);
TripShareSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
TripShareSchema.index({ 'people.userId': 1 });
