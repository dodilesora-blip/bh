import { WITHOUT_PRIVATE } from '../../properties/private-fields';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  ListingBoost,
  ListingBoostDocument,
  BoostType,
  BoostStatus,
} from '../schemas/listing-boost.schema';
import { Transaction, TransactionDocument, TransactionStatus, TransactionType } from '../schemas/transaction.schema';
import { Property, PropertyDocument } from '../../properties/schemas/property.schema';
import { CreateListingBoostDto } from '../dto/payment.dto';

/** The boosts that also put a listing in the "featured" rows */
const FEATURING = [BoostType.FEATURED, BoostType.HOMEPAGE];

@Injectable()
export class ListingBoostService {
  private readonly logger = new Logger(ListingBoostService.name);

  // Boost pricing in XAF
  private readonly BOOST_PRICING = {
    [BoostType.STANDARD]: {
      24: 2000,   // 24 hours
      168: 10000, // 7 days
      720: 35000, // 30 days
    },
    [BoostType.FEATURED]: {
      24: 5000,
      168: 25000,
      720: 80000,
    },
    [BoostType.HOMEPAGE]: {
      24: 10000,
      168: 50000,
      720: 150000,
    },
    [BoostType.SOCIAL_MEDIA]: {
      24: 3000,
      168: 15000,
      720: 45000,
    },
  };

  constructor(
    @InjectModel(ListingBoost.name) private listingBoostModel: Model<ListingBoostDocument>,
    @InjectModel(Transaction.name) private transactionModel: Model<TransactionDocument>,
    @InjectModel(Property.name) private propertyModel: Model<PropertyDocument>,
  ) {}

  /**
   * Get boost pricing
   */
  getBoostPricing(boostType: BoostType, duration: number): number {
    const pricing = this.BOOST_PRICING[boostType];
    
    if (!pricing) {
      throw new BadRequestException('Invalid boost type');
    }

    // Find closest duration or calculate proportionally
    if (pricing[duration]) {
      return pricing[duration];
    }

    // Calculate proportional price for custom durations
    const basePrice = pricing[24]; // 24-hour base price
    return Math.ceil((duration / 24) * basePrice);
  }

  /**
   * Get available boost options
   */
  getBoostOptions() {
    return Object.entries(this.BOOST_PRICING).map(([boostType, durations]) => ({
      type: boostType,
      description: this.getBoostDescription(boostType as BoostType),
      pricing: Object.entries(durations).map(([hours, price]) => ({
        duration: parseInt(hours),
        durationLabel: this.formatDuration(parseInt(hours)),
        price,
      })),
    }));
  }

  /**
   * Create boost request
   */
  async createBoostRequest(
    userId: string,
    dto: CreateListingBoostDto,
  ): Promise<{ boost: ListingBoost; price: number }> {
    // Validate property exists and user owns it
    const property = await this.propertyModel.findById(dto.propertyId);

    if (!property) {
      throw new NotFoundException('Property not found');
    }

    if (property.ownerId.toString() !== userId && property.agentId?.toString() !== userId) {
      throw new BadRequestException('You can only boost your own properties');
    }

    // Check for existing active boost
    const existingBoost = await this.listingBoostModel.findOne({
      propertyId: new Types.ObjectId(dto.propertyId),
      status: BoostStatus.ACTIVE,
      endDate: { $gte: new Date() },
    });

    if (existingBoost) {
      throw new BadRequestException('Property already has an active boost');
    }

    // Calculate price
    const price = this.getBoostPricing(dto.boostType, dto.duration);

    // Create boost record
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + dto.duration * 60 * 60 * 1000);

    const boost = new this.listingBoostModel({
      propertyId: new Types.ObjectId(dto.propertyId),
      userId: new Types.ObjectId(userId),
      boostType: dto.boostType,
      status: BoostStatus.PENDING,
      duration: dto.duration,
      price,
      currency: 'XAF',
      startDate,
      endDate,
      metadata: dto.metadata,
    });

    await boost.save();

    this.logger.log(`Boost request created: ${boost._id}`);

    return { boost, price };
  }

  /**
   * Activate boost after successful payment
   */
  async activateBoost(transactionId: string): Promise<ListingBoost> {
    try {
      this.logger.log(`Activating boost for transaction: ${transactionId}`);

      const transaction = await this.transactionModel.findById(transactionId);

      if (!transaction) {
        throw new NotFoundException('Transaction not found');
      }

      if (transaction.type !== TransactionType.BOOST_LISTING) {
        throw new BadRequestException('Transaction is not for listing boost');
      }

      const boostId = transaction.boostId;
      if (!boostId) {
        throw new BadRequestException('No boost associated with transaction');
      }

      const boost = await this.listingBoostModel.findById(boostId);

      if (!boost) {
        throw new NotFoundException('Boost not found');
      }

      if (transaction.status !== TransactionStatus.SUCCESS) {
        throw new BadRequestException('Payment not completed');
      }
      // Already done with this transaction: don't restart the clock
      if (boost.status === BoostStatus.ACTIVE && String(boost.transactionId ?? '') === String(transaction._id)) {
        return boost;
      }
      // Free boosts included in a plan are recorded with amount 0
      const included = transaction.metadata?.includedInPlan === true;
      if (!included && transaction.amount < boost.price) {
        this.logger.error(`Boost ${boost._id} costs ${boost.price} but transaction ${transaction._id} paid ${transaction.amount}`);
        throw new BadRequestException('Amount paid does not match the boost price');
      }

      // Activate boost
      boost.status = BoostStatus.ACTIVE;
      boost.transactionId = transaction._id as Types.ObjectId;
      boost.paymentDate = new Date();

      // Update start and end dates to now
      boost.startDate = new Date();
      boost.endDate = new Date(boost.startDate.getTime() + boost.duration * 60 * 60 * 1000);

      await boost.save();

      // Update property's featured status if needed
      if (FEATURING.includes(boost.boostType)) await this.feature(boost);

      this.logger.log(`Boost activated: ${boost._id}`);
      return boost;
    } catch (error) {
      this.logger.error('Activate boost error:', error);
      throw error;
    }
  }

  /**
   * Get user's active boosts
   */
  async getUserBoosts(
    userId: string,
    status?: BoostStatus,
  ): Promise<ListingBoost[]> {
    const filter: any = { userId: new Types.ObjectId(userId) };
    if (status) {
      filter.status = status;
    }

    return this.listingBoostModel
      .find(filter)
      .populate('propertyId', 'title images address')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Boost history of a property: an admin sees all of it, others only the boosts they made
   */
  async getPropertyBoosts(propertyId: string, user: { id: string; role: string }): Promise<ListingBoost[]> {
    if (!Types.ObjectId.isValid(propertyId)) throw new BadRequestException('Invalid property ID');
    const mine = user.role === 'admin' ? {} : { userId: new Types.ObjectId(user.id) };
    return this.listingBoostModel
      .find({ propertyId: new Types.ObjectId(propertyId), ...mine })
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Get active boosted properties for display
   */
  async getActiveBoostedProperties(
    boostType?: BoostType,
    limit: number = 10,
  ): Promise<ListingBoost[]> {
    const filter: any = {
      status: BoostStatus.ACTIVE,
      startDate: { $lte: new Date() },
      endDate: { $gte: new Date() },
    };

    if (boostType) {
      filter.boostType = boostType;
    }

    return this.listingBoostModel
      .find(filter)
      // Anyone can read this list: no payment details, no private calendar links
      .select('propertyId boostType status startDate endDate')
      .populate({
        path: 'propertyId',
        select: WITHOUT_PRIVATE,
        populate: [
          { path: 'ownerId', select: 'name profilePicture' },
          { path: 'agentId', select: 'name profilePicture agency' },
        ],
      })
      .sort({ startDate: -1 })
      .limit(limit)
      .exec();
  }

  private live() {
    const now = new Date();
    return { status: BoostStatus.ACTIVE, startDate: { $lte: now }, endDate: { $gte: now } };
  }

  /** Which listings are boosted now: the site only reports on those. Read at most once a minute. */
  private boosted: { at: number; ids: string[] } = { at: 0, ids: [] };
  async getBoostedIds(): Promise<string[]> {
    if (Date.now() - this.boosted.at > 60_000) {
      const ids = await this.listingBoostModel.distinct('propertyId', this.live());
      this.boosted = { at: Date.now(), ids: ids.map(String) };
    }
    return this.boosted.ids;
  }

  /** Who was already counted: a visitor counts once a day per listing, so results can't be pumped up */
  private counted = new Map<string, true>();

  async record(kind: 'impressions' | 'clicks', propertyIds: unknown, visitor: string): Promise<void> {
    const asked = (Array.isArray(propertyIds) ? propertyIds : []).slice(0, 50).filter((x): x is string => typeof x === 'string');
    if (!asked.length) return;
    const boosted = new Set(await this.getBoostedIds());
    const day = new Date().toISOString().slice(0, 10);
    const fresh = [...new Set(asked)].filter((id) => {
      const key = `${day}|${kind}|${id}|${visitor}`;
      if (!boosted.has(id) || this.counted.has(key)) return false;
      this.counted.set(key, true);
      return true;
    });
    // The oldest are forgotten first: the memory stays small
    for (const key of this.counted.keys()) { if (this.counted.size <= 50_000) break; this.counted.delete(key); }
    if (!fresh.length) return;
    await this.listingBoostModel.updateMany({ ...this.live(), propertyId: { $in: fresh.map((x) => new Types.ObjectId(x)) } }, { $inc: { [kind]: 1 } });
  }

  /**
   * Cancel boost
   */
  async cancelBoost(boostId: string, userId: string, reason: string): Promise<ListingBoost> {
    const boost = await this.listingBoostModel.findOne({
      _id: boostId,
      userId: new Types.ObjectId(userId),
    });

    if (!boost) {
      throw new NotFoundException('Boost not found');
    }

    if (boost.status === BoostStatus.EXPIRED || boost.status === BoostStatus.CANCELLED) {
      throw new BadRequestException('Boost already ended');
    }

    boost.status = BoostStatus.CANCELLED;
    boost.cancelledAt = new Date();
    boost.cancellationReason = reason;

    await boost.save();

    // Remove featured status from property if needed
    if (FEATURING.includes(boost.boostType)) await this.unfeature(boost);

    this.logger.log(`Boost cancelled: ${boost._id}`);
    return boost;
  }

  /**
   * Cron job: Check and expire boosts hourly
   */
  @Cron(CronExpression.EVERY_HOUR)
  async checkExpiredBoosts(): Promise<void> {
    try {
      this.logger.log('Running boost expiration check');

      const expiredBoosts = await this.listingBoostModel.find({
        status: BoostStatus.ACTIVE,
        endDate: { $lte: new Date() },
      });

      for (const boost of expiredBoosts) {
        boost.status = BoostStatus.EXPIRED;
        await boost.save();

        // Remove featured status from property
        if (FEATURING.includes(boost.boostType)) await this.unfeature(boost);

        this.logger.log(`Boost expired: ${boost._id}`);
      }

      this.logger.log(`Processed ${expiredBoosts.length} expired boosts`);
    } catch (error) {
      this.logger.error('Error checking expired boosts:', error);
    }
  }

  // ==========================================
  // PRIVATE HELPER METHODS
  // ==========================================

  /** The other paid boosts that keep this listing featured (or did, until the hourly check ends them) */
  private otherFeaturing(boost: ListingBoostDocument, more: any = {}) {
    return { _id: { $ne: boost._id }, propertyId: boost.propertyId, boostType: { $in: FEATURING }, status: BoostStatus.ACTIVE, ...more };
  }

  private async feature(boost: ListingBoostDocument): Promise<void> {
    const other = await this.listingBoostModel.findOne(this.otherFeaturing(boost)).select('keepFeatured').lean().exec();
    const before: any = await this.propertyModel.findByIdAndUpdate(boost.propertyId, { isFeatured: true }).select('isFeatured').lean().exec();
    // Already featured, and not by an earlier boost: that was HoroHouse's own choice
    const keep = other ? !!other.keepFeatured : before?.isFeatured === true;
    if (keep) await this.listingBoostModel.updateOne({ _id: boost._id }, { $set: { keepFeatured: true } });
  }

  private async unfeature(boost: ListingBoostDocument): Promise<void> {
    if (boost.keepFeatured) return;
    if (await this.listingBoostModel.exists(this.otherFeaturing(boost, { endDate: { $gt: new Date() } }))) return;
    await this.propertyModel.findByIdAndUpdate(boost.propertyId, { isFeatured: false });
  }

  private getBoostDescription(boostType: BoostType): string {
    const descriptions = {
      [BoostType.STANDARD]: 'Increase visibility in search results',
      [BoostType.FEATURED]: 'Featured in category listings',
      [BoostType.HOMEPAGE]: 'Premium placement on homepage',
      [BoostType.SOCIAL_MEDIA]: 'Promoted on our social media channels',
    };
    return descriptions[boostType];
  }

  private formatDuration(hours: number): string {
    if (hours < 24) {
      return `${hours} hours`;
    }
    const days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
}