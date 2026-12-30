import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Action, Channel, Device, Service } from './audience.rules';

/**
 * One phone or browser. `visitorId` is a random number it made up; no name, address or IP is kept.
 * Tied to an account once someone signs in on it.
 */
@Schema({ collection: 'audience_visitors', versionKey: false })
export class AudienceVisitor {
  @Prop({ required: true, unique: true, type: String }) visitorId: string;
  @Prop({ type: Types.ObjectId, index: true, sparse: true }) userId?: Types.ObjectId;
  @Prop({ type: String }) device?: Device;
  @Prop({ type: String }) lang?: string;
  /** Two letters, from the internet connection */
  @Prop({ type: String }) country?: string;
  @Prop({ type: String }) city?: string;
  /** Neighbourhood: only for people who let the app or site use their position */
  @Prop({ type: String }) area?: string;
  /** Rounded to about 1 km */
  @Prop({ type: Number }) lat?: number;
  @Prop({ type: Number }) lng?: number;
  /** The first link they came by */
  @Prop({ type: String }) channel?: Channel;
  @Prop({ type: String }) campaign?: string;
  /** Their own answer to "How did you hear about us?" */
  @Prop({ type: String }) heard?: Channel;
  @Prop({ type: Date }) firstAt?: Date;
  @Prop({ type: Date }) lastAt?: Date;
}
export type AudienceVisitorDocument = AudienceVisitor & Document;
export const AudienceVisitorSchema = SchemaFactory.createForClass(AudienceVisitor);

/** Something a visitor did: a search, a listing opened, a tap on a host's phone or WhatsApp */
@Schema({ collection: 'audience_events', versionKey: false })
export class AudienceEvent {
  @Prop({ required: true, type: String }) visitorId: string;
  @Prop({ type: Types.ObjectId }) userId?: Types.ObjectId;
  @Prop({ required: true, type: String }) action: Action;
  @Prop({ required: true, type: Date }) at: Date;
  @Prop({ type: Types.ObjectId }) propertyId?: Types.ObjectId;
  @Prop({ type: String }) service?: Service;
  /** The town or neighbourhood searched */
  @Prop({ type: String }) place?: string;
  @Prop({ type: String }) device?: Device;
  @Prop({ type: String }) country?: string;
  @Prop({ type: String }) city?: string;
}
export type AudienceEventDocument = AudienceEvent & Document;
export const AudienceEventSchema = SchemaFactory.createForClass(AudienceEvent);
AudienceEventSchema.index({ at: 1 });

/**
 * Where each phone or browser was last seen, for the live view: the page open, the internet
 * address, the town. Only from people who accepted it. Removed after 30 days (see AudienceService).
 * The indexes are made with the first record, not when the server starts.
 */
@Schema({ collection: 'audience_live', versionKey: false, autoIndex: false, autoCreate: false })
export class AudienceLive {
  @Prop({ required: true, type: String }) visitorId: string;
  @Prop({ type: Types.ObjectId }) userId?: Types.ObjectId;
  @Prop({ type: String }) device?: Device;
  @Prop({ type: String }) lang?: string;
  @Prop({ type: String }) country?: string;
  @Prop({ type: String }) city?: string;
  @Prop({ type: String }) area?: string;
  @Prop({ type: Number }) lat?: number;
  @Prop({ type: Number }) lng?: number;
  /** From the phone's own position (about 1 km), not guessed from the connection */
  @Prop({ type: Boolean }) precise?: boolean;
  @Prop({ type: String }) page?: string;
  @Prop({ type: Types.ObjectId }) propertyId?: Types.ObjectId;
  @Prop({ type: String }) ip?: string;
  /** When they opened this page */
  @Prop({ type: Date }) since?: Date;
  @Prop({ required: true, type: Date }) at: Date;
}
export type AudienceLiveDocument = AudienceLive & Document;
export const AudienceLiveSchema = SchemaFactory.createForClass(AudienceLive);

/** Each page opened, for one person's path. Removed after 30 days too */
@Schema({ collection: 'audience_steps', versionKey: false, autoIndex: false, autoCreate: false })
export class AudienceStep {
  @Prop({ required: true, type: String }) visitorId: string;
  @Prop({ type: Types.ObjectId }) userId?: Types.ObjectId;
  @Prop({ required: true, type: String }) page: string;
  @Prop({ type: Types.ObjectId }) propertyId?: Types.ObjectId;
  @Prop({ required: true, type: Date }) at: Date;
}
export type AudienceStepDocument = AudienceStep & Document;
export const AudienceStepSchema = SchemaFactory.createForClass(AudienceStep);

/** Accounts the owner left out of the numbers (test accounts) */
@Schema({ collection: 'audience_left_out', versionKey: false })
export class AudienceLeftOut {
  @Prop({ required: true, unique: true, type: Types.ObjectId }) userId: Types.ObjectId;
  @Prop({ type: Date }) at: Date;
}
export type AudienceLeftOutDocument = AudienceLeftOut & Document;
export const AudienceLeftOutSchema = SchemaFactory.createForClass(AudienceLeftOut);
