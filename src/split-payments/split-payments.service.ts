import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';

import {
  SplitPayment,
  SplitPaymentDocument,
  SplitPaymentStatus,
  TenantShareStatus,
} from './schemas/split-payment.schema';
import {
  CreateSplitPaymentDto,
  RecordTenantPaymentDto,
  SplitRentCalculatorDto,
} from './dto/split-payment.dto';
import { User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { DigitalLease, DigitalLeaseDocument, LeaseStatus } from '../digital-lease/schemas/digital-lease.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';

/** HoroHouse's part of rent paid online. Rent paid in cash and recorded by hand has no fee. */
export const RENT_PLATFORM_FEE_RATE = 0.1;
export function rentSplit(amount: number): { fee: number; landlordShare: number } {
  const fee = Math.round(amount * RENT_PLATFORM_FEE_RATE);
  return { fee, landlordShare: amount - fee };
}

@Injectable()
export class SplitPaymentsService {
  private readonly logger = new Logger(SplitPaymentsService.name);

  constructor(
    @InjectModel(SplitPayment.name)
    private splitPaymentModel: Model<SplitPaymentDocument>,
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
    private notificationsService: NotificationsService,
    @InjectModel(DigitalLease.name)
    private leaseModel: Model<DigitalLeaseDocument>,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // CALCULATOR — stateless, no DB write
  // ════════════════════════════════════════════

  /**
   * Pure calculation — returns per-tenant breakdown without writing to DB.
   * Used by the frontend split-rent widget before a lease is created.
   */
  calculateSplit(dto: SplitRentCalculatorDto): {
    totalRent: number;
    numberOfTenants: number;
    shares: Array<{ tenantIndex: number; amount: number; percentage: number }>;
    remainder: number;
  } {
    const { totalRent, numberOfTenants, customPercentages } = dto;

    if (customPercentages) {
      if (customPercentages.length !== numberOfTenants) {
        throw new BadRequestException(
          `customPercentages must have exactly ${numberOfTenants} entries.`,
        );
      }
      const sum = customPercentages.reduce((a, b) => a + b, 0);
      if (Math.abs(sum - 100) > 0.01) {
        throw new BadRequestException(
          `customPercentages must sum to 100 (got ${sum}).`,
        );
      }
    }

    const shares = Array.from({ length: numberOfTenants }, (_, i) => {
      const percentage = customPercentages
        ? customPercentages[i]
        : 100 / numberOfTenants;
      // Floor to whole XAF — remainder handled below
      const amount = Math.floor((totalRent * percentage) / 100);
      return { tenantIndex: i + 1, amount, percentage };
    });

    const distributed = shares.reduce((s, x) => s + x.amount, 0);
    const remainder = totalRent - distributed;

    // Add remainder to first tenant (standard rounding convention)
    if (remainder > 0) shares[0].amount += remainder;

    return { totalRent, numberOfTenants, shares, remainder };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LEDGER — CREATE & READ
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * A month added by hand. Only on your own active lease, and the home, the tenants and the
   * amounts come from the lease: anyone could otherwise ask any account for rent.
   */
  async createCycleFor(userId: string, dto: CreateSplitPaymentDto): Promise<SplitPayment> {
    const lease: any = Types.ObjectId.isValid(dto.leaseId) ? await this.leaseModel.findById(dto.leaseId).lean().exec() : null;
    if (!lease || String(lease.landlordUserId) !== userId) throw new NotFoundException('Lease not found');
    if (lease.status !== LeaseStatus.ACTIVE) throw new BadRequestException('Everyone must sign the lease before rent can be asked.');
    const start = new Date(dto.cycleStart);
    if (start < new Date(lease.leaseStart) || start >= new Date(lease.leaseEnd)) {
      throw new BadRequestException('This month is outside the dates of the lease.');
    }
    const due = new Map(dto.tenantShares.map((s) => [s.tenantUserId, s.dueDate]));
    return this.createCycle(userId, {
      ...dto,
      propertyId: String(lease.propertyId),
      totalRent: lease.monthlyRent,
      tenantShares: lease.tenants.map((t: any) => ({
        tenantUserId: String(t.tenantUserId),
        tenantName: t.tenantName,
        tenantPhone: t.tenantPhone,
        amountDue: t.rentShare,
        dueDate: due.get(String(t.tenantUserId)) ?? dto.cycleStart,
      })),
    });
  }

  /**
   * Create a billing-cycle ledger for a lease.
   * Called by DigitalLeaseService when a lease is activated,
   * or manually by the landlord for each month.
   *
   * Validates that tenant share amounts sum to totalRent.
   */
  async createCycle(
    landlordUserId: string,
    dto: CreateSplitPaymentDto,
  ): Promise<SplitPayment> {
    // Validate shares sum to totalRent
    const sharesSum = dto.tenantShares.reduce((s, t) => s + t.amountDue, 0);
    if (sharesSum !== dto.totalRent) {
      throw new BadRequestException(
        `Tenant shares sum to ${sharesSum} XAF but totalRent is ${dto.totalRent} XAF. They must match.`,
      );
    }

    // Prevent duplicate cycle for same lease + start date
    const existing = await this.splitPaymentModel
      .findOne({
        leaseId: new Types.ObjectId(dto.leaseId),
        cycleStart: new Date(dto.cycleStart),
      })
      .exec();

    if (existing) {
      throw new BadRequestException(
        `A payment cycle already exists for this lease starting ${dto.cycleStart}.`,
      );
    }

    const cycle = new this.splitPaymentModel({
      propertyId: new Types.ObjectId(dto.propertyId),
      leaseId: new Types.ObjectId(dto.leaseId),
      landlordUserId: new Types.ObjectId(landlordUserId),
      cycleLabel: dto.cycleLabel,
      cycleStart: new Date(dto.cycleStart),
      cycleEnd: new Date(dto.cycleEnd),
      totalRent: dto.totalRent,
      totalCollected: 0,
      status: SplitPaymentStatus.PENDING,
      tenantShares: dto.tenantShares.map((t) => ({
        tenantUserId: new Types.ObjectId(t.tenantUserId),
        tenantName: t.tenantName,
        tenantPhone: t.tenantPhone,
        amountDue: t.amountDue,
        amountPaid: 0,
        status: TenantShareStatus.UNPAID,
        momoPhone: t.momoPhone,
        momoProvider: t.momoProvider,
        dueDate: new Date(t.dueDate),
      })),
    });

    await cycle.save();

    // Notify each tenant of their share
    this.notifyTenantsOfNewCycle(cycle).catch((err) =>
      this.logger.warn(`Tenant cycle notification failed: ${err.message}`),
    );

    this.logger.log(
      `✅ Split payment cycle created: ${cycle._id} (${dto.cycleLabel}) — ${dto.tenantShares.length} tenants`,
    );

    return cycle;
  }

  async findById(cycleId: string): Promise<SplitPayment> {
    if (!Types.ObjectId.isValid(cycleId)) {
      throw new BadRequestException('Invalid cycle ID');
    }

    const cycle = await this.splitPaymentModel
      .findById(cycleId)
      .populate('propertyId', 'title address city')
      .exec();

    if (!cycle) throw new NotFoundException('Payment cycle not found');
    return cycle;
  }

  /** Get all cycles for a lease, newest first */
  /** A cycle for its landlord, a tenant in it, or an admin; others get 404 */
  async findByIdFor(cycleId: string, userId: string, isAdmin: boolean): Promise<SplitPayment> {
    const cycle: any = await this.findById(cycleId);
    const idOf = (v: any): string => String(v?._id ?? v ?? '');
    const inIt = idOf(cycle.landlordUserId) === userId
      || (cycle.tenantShares ?? []).some((t: any) => idOf(t.tenantUserId) === userId);
    if (!inIt && !isAdmin) throw new NotFoundException('Payment cycle not found');
    return cycle;
  }

  /** A lease's cycles; a landlord only sees their own */
  async findByLease(leaseId: string, landlordUserId?: string): Promise<SplitPayment[]> {
    if (!Types.ObjectId.isValid(leaseId)) throw new BadRequestException('Invalid lease ID');
    const filter: any = { leaseId: new Types.ObjectId(leaseId) };
    if (landlordUserId) filter.landlordUserId = new Types.ObjectId(landlordUserId);
    return this.splitPaymentModel
      .find(filter)
      .populate('propertyId', 'title address city')
      .sort({ cycleStart: -1 })
      .exec();
  }

  /** Get all cycles where the requesting user is a tenant */
  async findMyPayments(tenantUserId: string): Promise<SplitPayment[]> {
    return this.splitPaymentModel
      .find({ 'tenantShares.tenantUserId': new Types.ObjectId(tenantUserId) })
      .populate('propertyId', 'title address city images')
      .sort({ cycleStart: -1 })
      .exec();
  }

  /** Get all cycles for a landlord */
  async findByLandlord(
    landlordUserId: string,
    status?: SplitPaymentStatus,
  ): Promise<SplitPayment[]> {
    const filter: any = { landlordUserId: new Types.ObjectId(landlordUserId) };
    if (status) filter.status = status;

    return this.splitPaymentModel
      .find(filter)
      .populate('propertyId', 'title address city')
      .sort({ cycleStart: -1 })
      .exec();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PAYMENT RECORDING
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Record that a tenant has paid their share.
   * Called by the Flutterwave webhook handler or manually by the landlord.
   * Automatically recalculates cycle status after recording.
   */
  async recordPayment(
    cycleId: string,
    dto: RecordTenantPaymentDto,
    requestingUserId: string,
  ): Promise<SplitPayment> {
    const cycle = await this.splitPaymentModel.findById(cycleId).exec();
    if (!cycle) throw new NotFoundException('Payment cycle not found');

    // Only the landlord or an admin can record payments manually
    const requestingUser = await this.userModel
      .findById(requestingUserId)
      .select('role')
      .exec();

    const isLandlord = cycle.landlordUserId.toString() === requestingUserId;
    const isAdmin = requestingUser?.role === UserRole.ADMIN;

    // A tenant pays through checkout (payableShare); recording by hand is for the landlord.
    // (This used to accept anyone who named a tenant of the cycle, so any landlord account
    // could mark someone else's rent as paid.)
    if (!isLandlord && !isAdmin) {
      throw new ForbiddenException('You are not authorised to record this payment.');
    }

    // Find the tenant share to update
    const shareIndex = cycle.tenantShares.findIndex(
      (s) => s.tenantUserId.toString() === dto.tenantUserId,
    );

    if (shareIndex === -1) {
      throw new NotFoundException('Tenant share not found in this cycle.');
    }

    const share = cycle.tenantShares[shareIndex];

    if (share.status === TenantShareStatus.PAID) {
      throw new BadRequestException('This tenant has already paid for this cycle.');
    }

    // Update the share. What was paid before counts: this used to replace it, so the rest of a
    // partly paid rent never settled it.
    const paid = Math.min(share.amountDue, (share.amountPaid ?? 0) + dto.amountPaid);
    cycle.tenantShares[shareIndex].amountPaid = paid;
    cycle.tenantShares[shareIndex].status =
      paid >= share.amountDue
        ? TenantShareStatus.PAID
        : TenantShareStatus.UNPAID; // Partial — stays UNPAID until full
    cycle.tenantShares[shareIndex].paidAt = new Date();

    if (dto.momoTransactionId) {
      cycle.tenantShares[shareIndex].momoTransactionId = dto.momoTransactionId;
    }
    if (dto.momoProvider) {
      cycle.tenantShares[shareIndex].momoProvider = dto.momoProvider;
    }

    // Recalculate totals and cycle status
    cycle.totalCollected = cycle.tenantShares.reduce(
      (s, t) => s + t.amountPaid,
      0,
    );
    cycle.status = this.deriveCycleStatus(cycle.tenantShares);

    // Mark mongoose subdocument array as modified
    cycle.markModified('tenantShares');
    await cycle.save();

    // Notify landlord when all tenants have paid
    this.notifyIfComplete(cycle);

    this.logger.log(
      `✅ Payment recorded: tenant ${dto.tenantUserId} paid ${dto.amountPaid} XAF in cycle ${cycleId}`,
    );

    return cycle;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TENANT PAYS THEIR OWN SHARE (checkout: card or Mobile Money, confirmed by webhook)
  // ══════════════════════════════════════════════════════════════════════════

  /** What the tenant still owes in a cycle, for the checkout quote. Only that tenant can pay it. */
  async payableShare(cycleId: string, tenantUserId: string): Promise<{ amount: number; label: string; leaseId: string }> {
    if (!Types.ObjectId.isValid(cycleId)) throw new BadRequestException('Invalid cycle ID');
    const cycle: any = await this.splitPaymentModel.findById(cycleId).populate('propertyId', 'title').exec();
    // Not in this cycle → same answer as a missing one
    const share = cycle?.tenantShares?.find((s: any) => s.tenantUserId.toString() === tenantUserId);
    if (!cycle || !share) throw new NotFoundException('Payment cycle not found');
    if (cycle.status === SplitPaymentStatus.DISBURSED || share.status === TenantShareStatus.PAID || share.status === TenantShareStatus.WAIVED) {
      throw new ConflictException({ code: 'RENT_ALREADY_PAID', message: 'Votre part de ce loyer est déjà réglée.' });
    }
    const amount = Math.round(Math.max(0, (share.amountDue ?? 0) - (share.amountPaid ?? 0)));
    if (amount <= 0) throw new ConflictException({ code: 'RENT_ALREADY_PAID', message: 'Votre part de ce loyer est déjà réglée.' });
    const title = cycle.propertyId?.title ? String(cycle.propertyId.title) : 'Loyer';
    return { amount, label: `${title} · ${cycle.cycleLabel}`, leaseId: String(cycle.leaseId) };
  }

  /**
   * Checkout confirmed the tenant's payment: add it to their share. Safe to call again for the
   * same payment (webhook retries). 'not_possible' when the share was settled meanwhile (paid
   * another way, waived): checkout then flags the payment for a refund.
   */
  async markSharePaidFromCheckout(
    cycleId: string,
    tenantUserId: string,
    info: { amount: number; checkoutPaymentId: string; method?: string; providerReference?: string; paidAt?: Date },
  ): Promise<'activated' | 'already_done' | 'not_possible'> {
    if (!Types.ObjectId.isValid(cycleId)) return 'not_possible';
    const cycle = await this.splitPaymentModel.findById(cycleId).exec();
    if (!cycle) return 'not_possible';
    const i = cycle.tenantShares.findIndex((s) => s.tenantUserId.toString() === tenantUserId);
    if (i === -1) return 'not_possible';
    const share = cycle.tenantShares[i];
    if (share.checkoutPaymentId === info.checkoutPaymentId) return 'already_done';
    if (share.status === TenantShareStatus.PAID || share.status === TenantShareStatus.WAIVED || cycle.status === SplitPaymentStatus.DISBURSED) {
      return 'not_possible';
    }

    // Part of it was recorded another way (cash…) after this payment started: adding it all would
    // silently take too much. Checkout flags it for a refund. (1 XAF: the quote is rounded)
    const paid = (share.amountPaid ?? 0) + info.amount;
    if (paid > share.amountDue + 1) return 'not_possible';

    share.amountPaid = paid;
    share.status = paid >= share.amountDue - 1 ? TenantShareStatus.PAID : share.status;
    share.paidAt = info.paidAt ?? new Date();
    share.checkoutPaymentId = info.checkoutPaymentId;
    share.paymentMethod = info.method;
    if (info.providerReference) share.momoTransactionId = info.providerReference;
    cycle.totalCollected = cycle.tenantShares.reduce((s, t) => s + (t.amountPaid ?? 0), 0);
    cycle.status = this.deriveCycleStatus(cycle.tenantShares);
    cycle.markModified('tenantShares');
    await cycle.save();

    const cid = (cycle._id as Types.ObjectId).toString();
    const got = rentSplit(info.amount).landlordShare;
    this.notificationsService.create({
      userId: cycle.landlordUserId.toString(),
      type: NotificationType.PAYMENT_RECEIVED,
      title: `${share.tenantName} paid their rent`,
      message: `${info.amount.toLocaleString()} XAF paid for ${cycle.cycleLabel}. ${got.toLocaleString()} XAF go to your wallet, after the 10% fee.`,
      fr: { title: `${share.tenantName} a payé son loyer`, message: `${info.amount.toLocaleString('fr-FR')} XAF payés pour ${cycle.cycleLabel}. ${got.toLocaleString('fr-FR')} XAF vont dans votre portefeuille, après les frais de 10 %.` },
      metadata: { cycleId: cid, amount: info.amount, currency: 'XAF' },
    }).catch((err) => this.logger.warn(`Notification failed: ${err.message}`));
    this.notifyIfComplete(cycle);

    this.logger.log(`✅ Rent paid through checkout: tenant ${tenantUserId}, ${info.amount} XAF, cycle ${cid}`);
    return 'activated';
  }

  /** Tells the landlord when every tenant has paid */
  private notifyIfComplete(cycle: SplitPaymentDocument): void {
    if (cycle.status !== SplitPaymentStatus.COMPLETE) return;
    this.notificationsService.create({
      userId: cycle.landlordUserId.toString(),
      type: NotificationType.PAYMENT_RECEIVED,
      title: 'All tenants have paid!',
      message: `Full rent of ${cycle.totalRent.toLocaleString()} XAF collected for ${cycle.cycleLabel}.`,
      fr: { title: 'Tous les locataires ont payé !', message: `Loyer complet de ${cycle.totalRent.toLocaleString('fr-FR')} XAF encaissé pour ${cycle.cycleLabel}.` },
      metadata: {
        cycleId: (cycle._id as Types.ObjectId).toString(),
        amount: cycle.totalRent,
        currency: 'XAF',
      },
    }).catch((err) => this.logger.warn(`Notification failed: ${err.message}`));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LANDLORD ASKS A TENANT FOR THEIR SHARE (the payment itself: checkout/rent-request.controller)
  // ══════════════════════════════════════════════════════════════════════════

  /** Only the landlord of the cycle (or an admin) may ask, and only a tenant of that cycle */
  async assertCanRequest(cycleId: string, tenantUserId: string, requesterId: string, isAdmin: boolean): Promise<void> {
    const cycle = Types.ObjectId.isValid(cycleId) ? await this.splitPaymentModel.findById(cycleId).exec() : null;
    // Someone else's cycle → same answer as a missing one
    if (!cycle || (!isAdmin && cycle.landlordUserId.toString() !== requesterId)) throw new NotFoundException('Payment cycle not found');
    if (!cycle.tenantShares.some((s) => s.tenantUserId.toString() === tenantUserId)) throw new NotFoundException('Tenant share not found in this cycle.');
  }

  /** The prompt is on the tenant's phone: say who asks and what for, so it isn't mistaken for a scam */
  async tellTenantRequested(cycleId: string, tenantUserId: string, amount: number): Promise<void> {
    try {
      const cycle = await this.splitPaymentModel.findById(cycleId).exec();
      if (!cycle) return;
      await this.notificationsService.create({
        userId: tenantUserId,
        type: NotificationType.SYSTEM,
        title: 'Your landlord asks for the rent',
        message: `Approve ${amount.toLocaleString()} XAF on your phone for ${cycle.cycleLabel}.`,
        fr: { title: 'Votre propriétaire demande le loyer', message: `Validez ${amount.toLocaleString('fr-FR')} XAF sur votre téléphone pour ${cycle.cycleLabel}.` },
        metadata: { cycleId, leaseId: String(cycle.leaseId), amount, currency: 'XAF' },
      });
    } catch (err: any) {
      this.logger.warn(`Notification failed: ${err?.message}`);
    }
  }

  /** Whose wallet the rent of a cycle goes to */
  async landlordOf(cycleId: string): Promise<string | null> {
    const cycle = await this.splitPaymentModel.findById(cycleId).exec();
    return cycle ? cycle.landlordUserId.toString() : null;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CRON — mark overdue shares
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Runs daily at 08:00. Marks any UNPAID tenant shares past their due date
   * as OVERDUE and flips the cycle status accordingly.
   */
  @Cron('0 8 * * *')
  async markOverdueShares(): Promise<void> {
    const now = new Date();

    const staleCycles = await this.splitPaymentModel
      .find({
        status: { $in: [SplitPaymentStatus.PENDING, SplitPaymentStatus.PARTIAL] },
        'tenantShares.dueDate': { $lt: now },
        'tenantShares.status': TenantShareStatus.UNPAID,
      })
      .exec();

    let overdueCount = 0;

    for (const cycle of staleCycles) {
      let modified = false;

      for (const share of cycle.tenantShares) {
        if (
          share.status === TenantShareStatus.UNPAID &&
          share.dueDate < now
        ) {
          share.status = TenantShareStatus.OVERDUE;
          modified = true;
          overdueCount++;

          // Notify the overdue tenant
          this.notificationsService.create({
            userId: share.tenantUserId.toString(),
            type: NotificationType.SYSTEM,
            title: 'Rent payment overdue',
            message: `Your rent share of ${share.amountDue.toLocaleString()} XAF for ${cycle.cycleLabel} is now overdue.`,
            fr: { title: 'Loyer en retard', message: `Votre part de loyer de ${share.amountDue.toLocaleString('fr-FR')} XAF pour ${cycle.cycleLabel} est maintenant en retard.` },
            metadata: {
              cycleId: (cycle._id as Types.ObjectId).toString(),
              amount: share.amountDue,
              currency: 'XAF',
            },
          }).catch(() => {});
        }
      }

      if (modified) {
        cycle.status = this.deriveCycleStatus(cycle.tenantShares);
        cycle.markModified('tenantShares');
        await cycle.save();
      }
    }

    if (overdueCount > 0) {
      this.logger.log(`⏰ Marked ${overdueCount} tenant shares as OVERDUE`);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PRIVATE HELPERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Derives the aggregate cycle status from the individual tenant share statuses.
   * Called after every payment recording.
   */
  private deriveCycleStatus(
    shares: SplitPayment['tenantShares'],
  ): SplitPaymentStatus {
    const statuses = shares.map((s) => s.status);

    if (statuses.every((s) => s === TenantShareStatus.PAID)) {
      return SplitPaymentStatus.COMPLETE;
    }
    if (statuses.some((s) => s === TenantShareStatus.OVERDUE)) {
      return SplitPaymentStatus.OVERDUE;
    }
    if (statuses.some((s) => s === TenantShareStatus.PAID)) {
      return SplitPaymentStatus.PARTIAL;
    }
    return SplitPaymentStatus.PENDING;
  }

  private async notifyTenantsOfNewCycle(cycle: SplitPaymentDocument): Promise<void> {
    await Promise.all(
      cycle.tenantShares.map((share) =>
        this.notificationsService.create({
          userId: share.tenantUserId.toString(),
          type: NotificationType.SYSTEM,
          title: `Rent due — ${cycle.cycleLabel}`,
          message: `Your share of ${share.amountDue.toLocaleString()} XAF is due by ${share.dueDate.toLocaleDateString()}.`,
          fr: { title: `Loyer à payer — ${cycle.cycleLabel}`, message: `Votre part de ${share.amountDue.toLocaleString('fr-FR')} XAF est à payer avant le ${share.dueDate.toLocaleDateString('fr-FR')}.` },
          metadata: {
            cycleId: (cycle._id as Types.ObjectId).toString(),
            amount: share.amountDue,
            currency: 'XAF',
          },
        }),
      ),
    );
  }
}