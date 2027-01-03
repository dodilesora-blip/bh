import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type DamageClaimDocument = DamageClaim & Document;

export enum DamageStatus {
  /** The guest has until `answerBy` to agree or explain */
  WAITING_GUEST = 'waiting_guest',
  /** The guest disagreed or didn't answer: HoroHouse decides */
  REVIEW = 'review',
  /** Agreed, or decided by HoroHouse: the guest owes `amountDue` */
  AWAITING_PAYMENT = 'awaiting_payment',
  PAID = 'paid',
  /** HoroHouse decided nothing is owed */
  REJECTED = 'rejected',
  /** Taken back by the host */
  WITHDRAWN = 'withdrawn',
}
export const DAMAGE_OPEN = [DamageStatus.WAITING_GUEST, DamageStatus.REVIEW, DamageStatus.AWAITING_PAYMENT];

/** Something a guest broke or took during a stay: what the host asks for, and what came of it. */
@Schema({ collection: 'damage_claims', timestamps: true })
export class DamageClaim {
  @Prop({ type: Types.ObjectId, ref: 'Booking', required: true, unique: true })
  bookingId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  guestId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  hostId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Property', required: true })
  propertyId: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 2000 })
  description: string;

  @Prop({ type: [String], default: [] })
  photos: string[];

  /** XAF the host asks for */
  @Prop({ required: true, min: 1 })
  amountAsked: number;

  /** XAF the guest has to pay, once agreed or decided */
  @Prop()
  amountDue?: number;

  @Prop({ type: String, enum: Object.values(DamageStatus), default: DamageStatus.WAITING_GUEST })
  status: DamageStatus;

  @Prop({ required: true })
  answerBy: Date;

  @Prop({ trim: true, maxlength: 2000 })
  guestAnswer?: string;

  @Prop()
  guestAnsweredAt?: Date;

  /** Shown to both */
  @Prop({ trim: true, maxlength: 500 })
  decisionNote?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  decidedBy?: Types.ObjectId;

  @Prop()
  decidedAt?: Date;

  @Prop()
  paidAt?: Date;

  @Prop()
  checkoutPaymentId?: string;

  createdAt: Date;
  updatedAt: Date;
}

export const DamageClaimSchema = SchemaFactory.createForClass(DamageClaim);
DamageClaimSchema.index({ status: 1, createdAt: 1 });
DamageClaimSchema.index({ guestId: 1, status: 1 });
