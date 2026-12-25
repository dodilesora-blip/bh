import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type NewsletterDocument = Newsletter & Document;

@Schema({ timestamps: true })
export class Newsletter {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  /** False until they press the link in the confirmation email */
  @Prop({ default: true })
  isActive: boolean;

  /** At most one confirmation email a day to an address */
  @Prop({ type: Date })
  confirmSentAt?: Date;
}

export const NewsletterSchema = SchemaFactory.createForClass(Newsletter);