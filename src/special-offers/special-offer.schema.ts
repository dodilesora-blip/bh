import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type SpecialOfferDocument = SpecialOffer & Document;

/** A price a host gives one guest, in their chat, for given dates. */
@Schema({ collection: 'special_offers', timestamps: true })
export class SpecialOffer {
  @Prop({ type: Types.ObjectId, ref: 'Conversation', required: true, index: true })
  conversationId: Types.ObjectId;

  /** The host (or agent) of the listing */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  sentBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  guestId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Property', required: true })
  propertyId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Room' })
  roomId?: Types.ObjectId;

  @Prop({ required: true })
  checkIn: Date;

  @Prop({ required: true })
  checkOut: Date;

  @Prop({ required: true })
  nights: number;

  @Prop({ required: true, min: 1 })
  adults: number;

  @Prop({ default: 0 })
  children: number;

  /** XAF for the whole stay, fees included: what the guest pays */
  @Prop({ required: true, min: 1 })
  total: number;

  /** XAF: what the same stay cost when the offer was sent */
  @Prop({ required: true })
  normalTotal: number;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop()
  withdrawnAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const SpecialOfferSchema = SchemaFactory.createForClass(SpecialOffer);
