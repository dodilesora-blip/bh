import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

/** What the team changed on a day of the calendar. Anything missing keeps the value written in event-calendar.ts. */
@Schema({ timestamps: true })
export class EventSetting {
  @Prop({ type: String, required: true, unique: true }) key: string;
  @Prop({ type: Boolean }) on?: boolean;
  /** "HH:MM", Cameroon time */
  @Prop({ type: String }) time?: string;
  /** Another day for one year only: { "2027": "03-09" } */
  @Prop({ type: Object }) days?: Record<string, string>;
  /** { fr: { title, message }, en, ownerFr, ownerEn } */
  @Prop({ type: Object }) words?: Record<string, { title?: string; message?: string }>;
}
export type EventSettingDocument = EventSetting & Document;
export const EventSettingSchema = SchemaFactory.createForClass(EventSetting);
