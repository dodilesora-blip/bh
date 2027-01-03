import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';

import { SavedSearch, SavedSearchDocument, SearchFrequency } from './schemas/saved-search.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Property, PropertyDocument } from '../properties/schemas/property.schema';
import { EmailService } from '../email/email.service';
import { CreateSavedSearchDto, UpdateSavedSearchDto } from './dto/saved-search.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { MAX_KNOWN, searchQuery } from './search-query';

@Injectable()
export class SavedSearchesService {
  private readonly logger = new Logger(SavedSearchesService.name);

  constructor(
    @InjectModel(SavedSearch.name) private savedSearchModel: Model<SavedSearchDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Property.name) private propertyModel: Model<PropertyDocument>,
    private emailService: EmailService,
    private notifications: NotificationsService,
  ) {}

  /**
   * Create a new saved search with immediate check
   */
  async create(createDto: CreateSavedSearchDto, userId: string): Promise<SavedSearch> {
    try {
      // Check if user exists
      const user = await this.userModel.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      // Limit number of saved searches per user (e.g., 10)
      const existingSearches = await this.savedSearchModel.countDocuments({ userId: new Types.ObjectId(userId) });
      if (existingSearches >= 10) {
        throw new BadRequestException('Maximum number of saved searches (10) reached. Please delete an existing search to create a new one.');
      }

      // The homes already there are not news: only the ones that come later are announced
      const known = await this.matchingIds(createDto.searchCriteria, userId);
      const resultsCount = known.length;

      const savedSearch = new this.savedSearchModel({
        ...createDto,
        userId: new Types.ObjectId(userId),
        resultsCount,
        knownProperties: known,
        lastChecked: new Date(),
      });

      const saved = await savedSearch.save();
      this.logger.log(`Saved search created: ${saved._id} by user ${userId}`);

      return saved;
    } catch (error) {
      this.logger.error('Error creating saved search:', error);
      throw error;
    }
  }

  /**
   * Get all saved searches for a user
   */
  async findAllByUser(userId: string): Promise<SavedSearch[]> {
    try {
      const searches = await this.savedSearchModel
        .find({ userId: new Types.ObjectId(userId) })
        .select('-knownProperties')
        .sort({ createdAt: -1 })
        .exec();

      this.logger.log(`Retrieved ${searches.length} saved searches for user ${userId}`);
      return searches;
    } catch (error) {
      this.logger.error(`Error finding saved searches for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Get a specific saved search
   */
  async findOne(id: string, userId: string): Promise<SavedSearch> {
    try {
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid saved search ID');
      }

      const savedSearch = await this.savedSearchModel.findById(id).exec();

      if (!savedSearch) {
        throw new NotFoundException('Saved search not found');
      }

      // Check ownership
      if (savedSearch.userId.toString() !== userId) {
        throw new ForbiddenException('You can only access your own saved searches');
      }

      return savedSearch;
    } catch (error) {
      this.logger.error(`Error finding saved search ${id}:`, error);
      throw error;
    }
  }

  /**
   * Update a saved search
   */
  async update(id: string, updateDto: UpdateSavedSearchDto, userId: string): Promise<SavedSearch> {
    try {
      const savedSearch = await this.findOne(id, userId);

      // Other filters: what they find today is not news either
      const fresh: Record<string, unknown> = {};
      if (updateDto.searchCriteria) {
        const known = await this.matchingIds(updateDto.searchCriteria, userId);
        Object.assign(fresh, { resultsCount: known.length, knownProperties: known, newMatchingProperties: [] });
      } else if (updateDto.isActive && !savedSearch.isActive) {
        // Switched back on: the homes that came while it was off are not news
        Object.assign(fresh, { knownProperties: await this.matchingIds(savedSearch.searchCriteria, userId), newMatchingProperties: [] });
      }

      const updated = await this.savedSearchModel
        .findByIdAndUpdate(
          id,
          { ...updateDto, ...fresh, lastChecked: new Date() },
          { new: true }
        )
        .exec();

      if (!updated) {
        throw new NotFoundException('Saved search not found after update');
      }

      this.logger.log(`Saved search updated: ${id} by user ${userId}`);
      return updated;
    } catch (error) {
      this.logger.error(`Error updating saved search ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete a saved search
   */
  async remove(id: string, userId: string): Promise<void> {
    try {
      const savedSearch = await this.findOne(id, userId);

      await this.savedSearchModel.findByIdAndDelete(id).exec();
      this.logger.log(`Saved search deleted: ${id} by user ${userId}`);
    } catch (error) {
      this.logger.error(`Error deleting saved search ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get matching properties for a saved search
   */
 async getMatchingProperties(
  id: string,
  userId: string,
  page: number = 1,
  limit: number = 20
): Promise<{ properties: Property[]; total: number; page: number; totalPages: number }> {
  try {
    const savedSearch = await this.findOne(id, userId);
    const skip = (page - 1) * limit;

    const query = searchQuery(savedSearch.searchCriteria, userId);

    const [properties, total] = await Promise.all([
      this.propertyModel
        .find(query)
        .populate('ownerId', 'name profilePicture')
        .populate('agentId', 'name profilePicture agency')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.propertyModel.countDocuments(query),
    ]);

    // Seen: nothing left to announce
    await this.savedSearchModel.findByIdAndUpdate(id, {
      resultsCount: total,
      lastChecked: new Date(),
      newMatchingProperties: [],
    });

    const result = {
      properties,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };

    return result;
  } catch (error) {
    this.logger.error(`Error getting matching properties for saved search ${id}:`, error);
    throw error;
  }
}

  /**
   * Check for new properties matching saved searches (Cron job - runs every hour)
   */
  @Cron(CronExpression.EVERY_HOUR)
  async checkForNewMatches(): Promise<void> {
    await this.checkAll({ $in: [SearchFrequency.DAILY, SearchFrequency.WEEKLY] });
  }

  private async checkAll(frequency: any): Promise<void> {
    try {
      const searches = await this.savedSearchModel.find({ isActive: true, notificationFrequency: frequency }).exec();
      for (const search of searches) await this.updateNewMatches(search);
    } catch (error) {
      this.logger.error('Could not check the saved searches:', error);
    }
  }

  /**
   * Send notification emails for saved searches (Cron job - runs daily at 9 AM)
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendDailyNotifications(): Promise<void> {
    await this.sendNotifications(SearchFrequency.DAILY);
  }

  /**
   * Send instant notifications (Cron job - runs every 15 minutes)
   */
  @Cron('*/15 * * * *')
  async sendInstantNotifications(): Promise<void> {
    await this.checkAll(SearchFrequency.INSTANT);
    await this.sendNotifications(SearchFrequency.INSTANT);
  }

  /**
   * Send weekly notifications (Cron job - runs every Monday at 9 AM)
   */
  @Cron(CronExpression.EVERY_WEEK)
  async sendWeeklyNotifications(): Promise<void> {
    await this.sendNotifications(SearchFrequency.WEEKLY);
  }

  /**
   * Send notifications for a specific frequency
   */
  private async sendNotifications(frequency: SearchFrequency): Promise<void> {
    try {
      const searches = await this.savedSearchModel
        .find({ isActive: true, notificationFrequency: frequency, newMatchingProperties: { $exists: true, $ne: [] } })
        .select('_id')
        .lean()
        .exec();
      for (const { _id } of searches) {
        try {
          await this.announce(_id as Types.ObjectId);
        } catch (error) {
          this.logger.error(`Error sending notification for search ${_id}:`, error);
        }
      }
    } catch (error) {
      this.logger.error(`Error sending ${frequency} notifications:`, error);
    }
  }

  /** Push + email for one search. The list is emptied first, so two servers never announce it twice. */
  private async announce(id: Types.ObjectId): Promise<void> {
    const search = await this.savedSearchModel
      .findOneAndUpdate(
        { _id: id, isActive: true, newMatchingProperties: { $exists: true, $ne: [] } },
        { $set: { newMatchingProperties: [], lastNotificationSent: new Date() } },
        { new: false },
      )
      .exec();
    if (!search) return;
    const userId = String(search.userId);

    // Rented, hidden or dearer since it was found: no longer worth announcing
    const match = { ...searchQuery(search.searchCriteria, userId), _id: { $in: search.newMatchingProperties } };
    const [homes, count] = await Promise.all([
      this.propertyModel.find(match).sort({ createdAt: -1 }).limit(5).exec(),
      this.propertyModel.countDocuments(match),
    ]);
    if (!homes.length) return;

    const first = homes[0];
    const place = first.city ? ` · ${first.city}` : '';
    await this.notifications
      .create(
        {
          userId,
          type: NotificationType.SAVED_SEARCH,
          title: count === 1 ? 'A new home for you' : `${count} new homes for you`,
          message: count === 1 ? `${first.title}${place}` : `They match your search "${search.name}".`,
          link: count === 1 ? `/property/${first._id}` : `/saved-searches/${search._id}`,
          metadata: { savedSearchId: String(search._id), propertyId: String(first._id) },
        } as any,
        {
          title: count === 1 ? 'Un nouveau logement pour vous' : `${count} nouveaux logements pour vous`,
          message: count === 1 ? `${first.title}${place}` : `Ils correspondent à votre recherche « ${search.name} ».`,
        },
      )
      .catch((e) => this.logger.error(`Saved search notice failed: ${e?.message}`));

    const user = await this.userModel.findById(userId).select('email name emailNotifications').exec();
    if (user?.email && (user as any).emailNotifications !== false) {
      await this.emailService.sendSavedSearchNotification(user.email, user.name || 'there', search.name, homes, String(search._id));
    }
  }

  /** Homes that match and were not there before (new ones, or ones whose price now fits) */
  private async updateNewMatches(search: SavedSearchDocument): Promise<void> {
    try {
      const ids = await this.matchingIds(search.searchCriteria, String(search.userId));
      const set = { lastChecked: new Date(), resultsCount: ids.length };
      // Saved before this was kept: today's homes are the starting point
      if (!search.knownProperties) {
        await this.savedSearchModel.updateOne({ _id: search._id }, { $set: { ...set, knownProperties: ids } });
        return;
      }
      const known = new Set(search.knownProperties.map(String));
      const fresh = ids.filter((x) => !known.has(String(x)));
      await this.savedSearchModel.updateOne(
        { _id: search._id },
        fresh.length
          ? { $set: set, $addToSet: { newMatchingProperties: { $each: fresh }, knownProperties: { $each: fresh } } }
          : { $set: set },
      );
    } catch (error) {
      this.logger.error(`Error updating new matches for search ${search._id}:`, error);
    }
  }

  private async matchingIds(criteria: any, userId: string): Promise<Types.ObjectId[]> {
    const rows = await this.propertyModel
      .find(searchQuery(criteria, userId)).sort({ createdAt: -1 }).limit(MAX_KNOWN).select('_id').lean().exec();
    return rows.map((r) => r._id as Types.ObjectId);
  }

  /**
   * Get statistics for user's saved searches
   */
  async getStatistics(userId: string): Promise<any> {
    try {
      const searches = await this.savedSearchModel
        .find({ userId: new Types.ObjectId(userId) })
        .exec();

      const statistics = {
        totalSearches: searches.length,
        activeSearches: searches.filter(s => s.isActive).length,
        totalNewMatches: searches.reduce((sum, s) => sum + (s.newMatchingProperties?.length || 0), 0),
        byFrequency: {
          instant: searches.filter(s => s.notificationFrequency === SearchFrequency.INSTANT).length,
          daily: searches.filter(s => s.notificationFrequency === SearchFrequency.DAILY).length,
          weekly: searches.filter(s => s.notificationFrequency === SearchFrequency.WEEKLY).length,
          never: searches.filter(s => s.notificationFrequency === SearchFrequency.NEVER).length,
        },
        totalResults: searches.reduce((sum, s) => sum + (s.resultsCount || 0), 0),
      };

      return statistics;
    } catch (error) {
      this.logger.error(`Error getting statistics for user ${userId}:`, error);
      throw error;
    }
  }
}
