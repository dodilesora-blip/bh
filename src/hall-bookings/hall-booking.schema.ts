// A request to book a salle de fête for one date and slot. The guest asks, the owner accepts
// or declines. Payment (deposit, balance, caution) comes after acceptance.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { HALL_CANCELLATIONS, HALL_SLOTS, type HallCancellation, type HallSlot } from '../properties/event-hall';
import type { HallPrice } from './hall-pricing';

export type HallBookingDocument = HallBooking & Document;

export enum HallBookingStatus {
  /** Sent by the guest, waiting for the owner */
  REQUESTED = 'requested',
  /** The owner said yes: the date and slot are held */
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

/** The parts a guest pays: deposit (30 %) after acceptance, then the balance; the caution apart */
export const HALL_PAY_PARTS = ['deposit', 'balance', 'caution'] as const;
export type HallPayPart = (typeof HALL_PAY_PARTS)[number];

/** A part once paid (through checkout: Mobile Money or card) */
export interface HallPartPaid {
  amount: number;
  paidAt: Date;
  checkoutPaymentId: string;
  method?: string;
  providerReference?: string;
  /** Deposit and balance: what the owner gets after HoroHouse's commission, held until the day after the event */
  hostShare?: number;
  platformFee?: number;
}

export const CAUTION_STATES = ['none', 'held', 'settling', 'refunded', 'kept', 'partly_kept'] as const;
export type CautionState = (typeof CAUTION_STATES)[number];

export interface CautionSettlement {
  /** Given back to the guest (CamerPay refund, or their HoroHouse wallet when paid from it) */
  refunded: number;
  /** Kept for damage, credited to the owner's wallet */
  kept: number;
  reason?: string;
  note?: string;
  via?: 'camerpay' | 'wallet';
  at: Date;
  by: string;
  byName?: string;
  /** The last failed attempt (the caution stays held) */
  error?: string;
}

/** Statuses that hold the date and slot */
export const HOLDING_STATUSES = [HallBookingStatus.ACCEPTED, HallBookingStatus.COMPLETED];

@Schema({ timestamps: true })
export class HallBooking {
  @Prop({ type: Types.ObjectId, ref: 'Property', required: true, index: true })
  propertyId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  guestId: Types.ObjectId;

  /** The hall's owner (who accepts) */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  hostId: Types.ObjectId;

  /** The event's date, "YYYY-MM-DD" (a calendar day in Cameroon) */
  @Prop({ required: true, match: /^\d{4}-\d{2}-\d{2}$/ })
  date: string;

  @Prop({ type: String, enum: HALL_SLOTS, required: true })
  slot: HallSlot;

  @Prop({ required: true, min: 1 })
  guests: number;

  @Prop({ default: 'other' })
  eventType: string;

  @Prop({ type: [{ name: String, price: Number }], default: [] })
  extras: { name: string; price: number }[];

  @Prop({ trim: true, maxlength: 1000, default: '' })
  message: string;

  @Prop({ type: Object, required: true })
  price: HallPrice;

  /** The hall's cancellation rule when the guest asked: later changes don't touch this booking */
  @Prop({ type: String, enum: HALL_CANCELLATIONS })
  cancellationPolicy?: HallCancellation;

  @Prop({ type: String, enum: Object.values(HallBookingStatus), default: HallBookingStatus.REQUESTED, index: true })
  status: HallBookingStatus;

  @Prop({ trim: true, maxlength: 500 })
  declineReason?: string;

  @Prop({ trim: true, maxlength: 500 })
  cancelReason?: string;

  @Prop({ type: String, enum: ['guest', 'host'] })
  cancelledBy?: 'guest' | 'host';

  @Prop()
  answeredAt?: Date;

  /** What was paid, part by part */
  @Prop({ type: Object, default: {} })
  payments: Partial<Record<HallPayPart, HallPartPaid>>;

  /** The owner's money held in their wallet (pending) until the day after the event */
  @Prop({ default: 0 })
  hostHeld: number;

  /** When the held money became withdrawable */
  @Prop()
  payoutReleasedAt?: Date;

  /**
   * The caution is kept by HoroHouse and given back after the event. The team can keep all
   * or part of it for damage: that part goes to the owner. `settling` while a refund runs.
   */
  @Prop({ type: String, enum: CAUTION_STATES, default: 'none' })
  cautionState: CautionState;

  /** How the team settled the caution */
  @Prop({ type: Object })
  cautionSettlement?: CautionSettlement;
}

export const HallBookingSchema = SchemaFactory.createForClass(HallBooking);
// Availability and clash checks: one hall, one date
HallBookingSchema.index({ propertyId: 1, date: 1, status: 1 });
