import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { isEventDay } from '../notifications/event-calendar';
import { NotificationsService } from '../notifications/notifications.service';
import { HostOnboardingService } from './host-onboarding.service';
import { ApprovalStatus, Property, PropertyDocument } from './schemas/property.schema';

const DAY_MS = 86_400_000;
/** Days since the host was last told: a reminder, a second one, then the team is asked to call */
const WAIT_DAYS = [2, 5, 3];

/**
 * Homes the team set up that their host hasn't published: the host is reminded after 2 days and
 * again 5 days later; 3 days after that, the team gets a note to call them, and it stops there.
 * "Remind" on the admin screen restarts the current wait. Turn it off with HOST_REMINDERS=off.
 */
@Injectable()
export class HostReminderScheduler {
  private readonly logger = new Logger(HostReminderScheduler.name);
  private running = false;

  constructor(
    @InjectModel(Property.name) private readonly propertyModel: Model<PropertyDocument>,
    private readonly hostOnboarding: HostOnboardingService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  /** Only the live server: a computer's copy uses the same database, and its links go nowhere */
  private get live(): boolean {
    return !/localhost|127\.0\.0\.1/.test(this.config.get<string>('FRONTEND_URL', 'http://localhost'))
      && (process.env.HOST_REMINDERS ?? '').toLowerCase() !== 'off';
  }

  @Cron('0 10 * * *', { name: 'host-reminders', timeZone: 'Africa/Douala' })
  async run(): Promise<void> {
    if (!this.live || this.running) return;
    // That day everyone already gets a message (event-calendar.ts)
    if (isEventDay(new Date())) return;
    this.running = true;
    try {
      const done = await this.followUp();
      if (done) this.logger.log(`Homes waiting for their host followed up: ${done}`);
    } catch (e: any) {
      this.logger.error(`Host reminders failed: ${e?.message}`);
    } finally {
      this.running = false;
    }
  }

  async followUp(now = new Date()): Promise<number> {
    const waiting: any[] = await this.propertyModel
      .find({
        awaitingHostConfirmation: true,
        approvalStatus: ApprovalStatus.APPROVED,
        createdAt: { $lte: new Date(now.getTime() - DAY_MS) },
        $or: [{ hostFollowUps: { $exists: false } }, { hostFollowUps: { $lt: WAIT_DAYS.length } }],
      } as any)
      .select('title createdAt ownerId +hostToldAt +hostFollowUps')
      .populate('ownerId', 'name')
      .sort({ createdAt: 1 })
      .limit(100)
      .lean()
      .exec();

    let done = 0;
    for (const p of waiting) {
      const stage = Number(p.hostFollowUps ?? 0);
      const since = new Date(p.hostToldAt ?? p.createdAt).getTime();
      // A few hours of slack, so a home told at 11:00 isn't pushed to the day after
      if (now.getTime() - since < WAIT_DAYS[stage] * DAY_MS - 6 * 3600_000) continue;
      try {
        // Taken before sending, so a restart or a second server never sends it twice
        const taken = await this.propertyModel.updateOne(
          { _id: p._id, awaitingHostConfirmation: true, hostFollowUps: stage === 0 ? { $in: [null, 0] } : stage } as any,
          { $set: { hostFollowUps: stage + 1, hostToldAt: now } },
          { timestamps: false },
        ).exec();
        if (!taken.modifiedCount) continue;
        if (stage < 2) await this.hostOnboarding.sendToHost(String(p._id), null, true);
        else await this.askTeam(p);
        done++;
      } catch (e: any) {
        this.logger.warn(`Follow-up for listing ${p._id} failed: ${e?.message}`);
      }
    }
    return done;
  }

  private askTeam(p: any): Promise<void> {
    const host = String(p.ownerId?.name ?? '').trim() || 'The host';
    return this.notifications.notifyAdmins({
      title: 'A host needs a call',
      message: `${host} hasn’t published "${String(p.title ?? '').trim()}" after two reminders. A phone call may help.`,
      link: '/admin/publish-for-host',
      metadata: { kind: 'host_needs_call', propertyId: String(p._id) },
    });
  }
}
