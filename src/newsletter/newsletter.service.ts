import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Newsletter, NewsletterDocument } from './schemas/newsletter.schema';
import { SubscribeNewsletterDto } from './dto/newsletter.dto';
import { EmailService } from '../email/email.service';

@Injectable()
export class NewsletterService {
  private readonly logger = new Logger(NewsletterService.name);

  constructor(
    @InjectModel(Newsletter.name) private newsletterModel: Model<NewsletterDocument>,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Anyone can type anyone's address: nothing is subscribed until the link in the email is pressed,
   * an address gets one such email a day at most, and the answer never says who is subscribed.
   */
  async subscribe(dto: SubscribeNewsletterDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const answer = { message: 'Check your inbox to confirm.' };
    await this.newsletterModel.updateOne({ email }, { $setOnInsert: { email, isActive: false } }, { upsert: true });
    const mine = await this.newsletterModel.updateOne(
      { email, isActive: { $ne: true }, $or: [{ confirmSentAt: null }, { confirmSentAt: { $lt: new Date(Date.now() - 86_400_000) } }] },
      { $set: { confirmSentAt: new Date() } },
    );
    if (mine.modifiedCount) {
      this.emailService.sendNewsletterConfirm(email).catch((err) => this.logger.error(`Newsletter confirmation not sent: ${err.message}`));
    }
    return answer;
  }

  /** The link in the confirmation email */
  async confirm(email: string): Promise<void> {
    const r = await this.newsletterModel.updateOne({ email: email.trim().toLowerCase(), isActive: { $ne: true } }, { $set: { isActive: true } });
    if (r.modifiedCount) {
      this.emailService.sendNewsletterWelcome(email).catch((err) => this.logger.error(`Failed to send newsletter welcome: ${err.message}`));
    }
  }

  async unsubscribe(email: string): Promise<{ message: string }> {
    await this.newsletterModel.updateOne({ email: email.trim().toLowerCase() }, { isActive: false });
    return { message: 'Successfully unsubscribed.' };
  }
}