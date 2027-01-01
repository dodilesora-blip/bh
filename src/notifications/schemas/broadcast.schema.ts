import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/**
 * A message the team sends to many people. It is kept in the database while it goes out, with how
 * far it got: a restart, a slow provider or a daily email limit only pauses it.
 */
@Schema({ timestamps: true })
export class Broadcast {
  /** Made by the page for each message: pressing Send again after a lost answer changes nothing */
  @Prop({ type: String }) requestId?: string;
  /** The site it was sent from. A developer's own server and the live one share the database: each only sends its own. */
  @Prop({ type: String, required: true }) site: string;
  @Prop({ type: Types.ObjectId, ref: 'User' }) adminId?: Types.ObjectId;

  @Prop({ type: String, required: true }) title: string;
  @Prop({ type: String, required: true }) message: string;
  @Prop({ type: String }) link?: string;
  @Prop({ type: String, required: true }) type: string;
  @Prop({ type: Object }) metadata?: Record<string, any>;
  /** A big day of the calendar (event-calendar.ts): its words for each language and kind of account */
  @Prop({ type: String }) event?: string;
  @Prop({ type: Object }) texts?: Record<string, any>;
  /** After this, the rest isn't sent: nobody wants a Christmas message on the 27th */
  @Prop({ type: Date }) until?: Date;

  @Prop({ type: String, required: true }) target: string;
  @Prop({ type: String }) role?: string;
  @Prop({ type: [Types.ObjectId], default: undefined }) userIds?: Types.ObjectId[];
  @Prop({ type: String, required: true }) channel: string;

  @Prop({ type: String, enum: ['sending', 'waiting', 'done', 'stopped', 'failed'], default: 'sending' }) status: string;
  /** What is going out now */
  @Prop({ type: String, enum: ['list', 'push', 'email', 'check', 'end'], default: 'list' }) stage: string;
  /** The last account handled in this stage */
  @Prop({ type: Types.ObjectId }) after?: Types.ObjectId | null;
  /** Why it is waiting or failed: daily_limit, monthly_limit, provider, too_late, or the provider's own code */
  @Prop({ type: String }) why?: string | null;
  @Prop({ type: Date }) resumeAt?: Date | null;
  @Prop({ type: Number, default: 0 }) tries: number;

  /** Which run holds it, and until when: only one server works on it at a time */
  @Prop({ type: String }) owner?: string | null;
  @Prop({ type: Date }) lockedUntil?: Date | null;

  @Prop({ type: Number, default: 0 }) people: number;
  @Prop({ type: Number, default: 0 }) phones: number;
  @Prop({ type: Number, default: 0 }) phonesSent: number;
  @Prop({ type: Number, default: 0 }) phonesFailed: number;
  /** Phones where the app was removed: forgotten on the way */
  @Prop({ type: Number, default: 0 }) phonesGone: number;
  @Prop({ type: String }) phoneWhy?: string;
  @Prop({ type: Number, default: 0 }) emails: number;
  @Prop({ type: Number, default: 0 }) emailsSent: number;
  @Prop({ type: Number, default: 0 }) emailsFailed: number;

  /** What Expo answered, to ask a little later whether Apple and Google took it */
  @Prop({ type: [{ _id: false, id: String, token: String }], default: [], select: false }) tickets: { id: string; token: string }[];

  @Prop({ type: Date }) endedAt?: Date;
  createdAt?: Date;
}

export type BroadcastDocument = Broadcast & Document;
export const BroadcastSchema = SchemaFactory.createForClass(Broadcast);
BroadcastSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });
BroadcastSchema.index({ status: 1, site: 1 });
BroadcastSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 });
