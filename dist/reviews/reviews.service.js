"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var ReviewsService_1;
var _a, _b, _c, _d, _e, _f, _g;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const review_schema_1 = require("./schemas/review.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const appointment_schema_1 = require("../appointments/schemas/appointment.schema");
const digital_lease_schema_1 = require("../digital-lease/schemas/digital-lease.schema");
const room_schema_1 = require("../rooms/schemas/room.schema");
const review_topics_util_1 = require("./review-topics.util");
const REVIEW_WINDOW_DAYS = 14;
let ReviewsService = ReviewsService_1 = class ReviewsService {
    reviewModel;
    propertyModel;
    userModel;
    bookingModel;
    appointmentModel;
    leaseModel;
    roomModel;
    logger = new common_1.Logger(ReviewsService_1.name);
    constructor(reviewModel, propertyModel, userModel, bookingModel, appointmentModel, leaseModel, roomModel) {
        this.reviewModel = reviewModel;
        this.propertyModel = propertyModel;
        this.userModel = userModel;
        this.bookingModel = bookingModel;
        this.appointmentModel = appointmentModel;
        this.leaseModel = leaseModel;
        this.roomModel = roomModel;
    }
    async create(createReviewDto, user) {
        try {
            const { reviewType } = createReviewDto;
            if (reviewType === review_schema_1.ReviewType.STAY || reviewType === review_schema_1.ReviewType.GUEST) {
                return this.createBookingReview(createReviewDto, user);
            }
            if (reviewType === review_schema_1.ReviewType.INSIGHT) {
                return this.createInsightReview(createReviewDto, user);
            }
            if (reviewType === review_schema_1.ReviewType.PROPERTY) {
                return this.createPropertyReviewFromStay(createReviewDto, user);
            }
            return this.createStandardReview(createReviewDto, user);
        }
        catch (error) {
            this.logger.error('Error creating review:', error);
            throw error;
        }
    }
    async createInsightReview(dto, user) {
        if (!dto.insightId) {
            throw new common_1.BadRequestException('insightId is required for insight reviews');
        }
        const PostModel = this.reviewModel.db.model('Post');
        const post = await PostModel.findById(dto.insightId);
        if (!post)
            throw new common_1.NotFoundException('Insight/Article not found');
        const review = new this.reviewModel({
            userId: user._id,
            userName: user.name,
            reviewType: dto.reviewType,
            reviewerRole: review_schema_1.ReviewerRole.GUEST,
            insightId: new mongoose_2.Types.ObjectId(dto.insightId),
            rating: dto.rating,
            comment: dto.comment,
            images: dto.images ?? [],
            verified: true,
            bookingVerified: false,
            isPublished: true,
        });
        const saved = await review.save();
        await PostModel.findByIdAndUpdate(dto.insightId, { $inc: { commentCount: 1 } });
        this.logger.log(`Insight review created: ${saved._id} by user ${user._id}`);
        return saved;
    }
    async createPropertyReviewFromStay(dto, user) {
        if (!dto.propertyId)
            throw new common_1.BadRequestException('propertyId is required for property reviews');
        if (!mongoose_2.Types.ObjectId.isValid(dto.propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const stays = await this.bookingModel
            .find({ guestId: user._id, propertyId: new mongoose_2.Types.ObjectId(dto.propertyId), status: booking_schema_1.BookingStatus.COMPLETED })
            .select('checkOut actualCheckOut guestReviewLeft')
            .sort({ checkOut: -1 })
            .limit(20)
            .lean()
            .exec();
        if (!stays.length)
            throw new common_1.ForbiddenException('You can review a place after you have stayed there');
        const now = Date.now();
        const open = stays.find((stay) => {
            const checkout = new Date(stay.actualCheckOut ?? stay.checkOut).getTime();
            return !stay.guestReviewLeft && Math.floor((now - checkout) / 86_400_000) <= REVIEW_WINDOW_DAYS;
        });
        if (!open)
            throw new common_1.BadRequestException('You have already reviewed your stays here, or the time to review has passed');
        return this.createBookingReview({ ...dto, reviewType: review_schema_1.ReviewType.STAY, bookingId: String(open._id), propertyId: undefined }, user);
    }
    async createStandardReview(dto, user) {
        if (dto.reviewType === review_schema_1.ReviewType.PROPERTY && !dto.propertyId) {
            throw new common_1.BadRequestException('propertyId is required for property reviews');
        }
        if (dto.reviewType === review_schema_1.ReviewType.AGENT && !dto.agentId) {
            throw new common_1.BadRequestException('agentId is required for agent reviews');
        }
        const existing = await this.checkExistingReview(user._id, dto.propertyId, dto.agentId);
        if (existing) {
            throw new common_1.BadRequestException(`You have already reviewed this ${dto.reviewType}`);
        }
        if (dto.propertyId) {
            const property = await this.propertyModel.findById(dto.propertyId);
            if (!property)
                throw new common_1.NotFoundException('Property not found');
        }
        if (dto.agentId) {
            const agent = await this.userModel.findOne({
                _id: dto.agentId,
                role: { $in: [user_schema_1.UserRole.HOST, user_schema_1.UserRole.AGENT, user_schema_1.UserRole.LANDLORD] },
                isActive: true,
            });
            if (!agent)
                throw new common_1.NotFoundException('Agent not found');
            if (String(agent._id) === String(user._id)) {
                throw new common_1.ForbiddenException('You cannot review yourself');
            }
            if (!(await this.hasDealtWith(user._id, agent._id))) {
                throw new common_1.ForbiddenException('You can review an agent after a stay, a viewing or a lease with them');
            }
        }
        const review = new this.reviewModel({
            userId: user._id,
            userName: user.name,
            reviewType: dto.reviewType,
            reviewerRole: review_schema_1.ReviewerRole.GUEST,
            propertyId: dto.propertyId ? new mongoose_2.Types.ObjectId(dto.propertyId) : undefined,
            agentId: dto.agentId ? new mongoose_2.Types.ObjectId(dto.agentId) : undefined,
            rating: dto.rating,
            comment: dto.comment,
            images: dto.images ?? [],
            verified: true,
            bookingVerified: dto.reviewType === review_schema_1.ReviewType.AGENT,
            isPublished: true,
        });
        const saved = await review.save();
        if (dto.propertyId)
            await this.updatePropertyRating(dto.propertyId);
        if (dto.agentId)
            await this.updateAgentRating(dto.agentId);
        this.logger.log(`Standard review created: ${saved._id} by user ${user._id}`);
        return saved;
    }
    async canReviewAgent(userId, agentId) {
        if (!mongoose_2.Types.ObjectId.isValid(agentId))
            return { canReview: false, reason: 'not_found' };
        if (String(userId) === String(agentId))
            return { canReview: false, reason: 'self' };
        const me = new mongoose_2.Types.ObjectId(String(userId));
        const agent = new mongoose_2.Types.ObjectId(agentId);
        const already = await this.reviewModel.exists({ userId: me, agentId: agent, reviewType: review_schema_1.ReviewType.AGENT, isActive: true });
        if (already)
            return { canReview: false, reason: 'already' };
        if (!(await this.hasDealtWith(me, agent)))
            return { canReview: false, reason: 'no_dealing' };
        return { canReview: true };
    }
    async hasDealtWith(userId, agentId) {
        const [stay, viewing, lease] = await Promise.all([
            this.bookingModel.exists({ guestId: userId, hostId: agentId, status: booking_schema_1.BookingStatus.COMPLETED }),
            this.appointmentModel.exists({ agentId, clientId: userId, status: appointment_schema_1.AppointmentStatus.COMPLETED }),
            this.leaseModel.exists({
                landlordUserId: agentId,
                'tenants.tenantUserId': userId,
                status: { $in: [digital_lease_schema_1.LeaseStatus.ACTIVE, digital_lease_schema_1.LeaseStatus.EXPIRED, digital_lease_schema_1.LeaseStatus.TERMINATED] },
            }),
        ]);
        return !!(stay || viewing || lease);
    }
    async createBookingReview(dto, user) {
        if (!dto.bookingId) {
            throw new common_1.BadRequestException('bookingId is required for stay and guest reviews');
        }
        const booking = await this.bookingModel
            .findById(dto.bookingId)
            .populate('propertyId', 'title city')
            .exec();
        if (!booking)
            throw new common_1.NotFoundException('Booking not found');
        if (booking.status !== booking_schema_1.BookingStatus.COMPLETED) {
            throw new common_1.BadRequestException('Reviews can only be submitted after a completed stay');
        }
        const isGuest = booking.guestId.toString() === user._id.toString();
        const isHost = booking.hostId.toString() === user._id.toString();
        if (dto.reviewType === review_schema_1.ReviewType.STAY && !isGuest) {
            throw new common_1.ForbiddenException('Only the guest who completed this booking can submit a stay review');
        }
        if (dto.reviewType === review_schema_1.ReviewType.GUEST && !isHost) {
            throw new common_1.ForbiddenException('Only the host of this booking can submit a guest review');
        }
        const checkoutDate = booking.actualCheckOut ?? booking.checkOut;
        const daysSinceCheckout = Math.floor((Date.now() - checkoutDate.getTime()) / (1000 * 60 * 60 * 24));
        if (daysSinceCheckout > REVIEW_WINDOW_DAYS) {
            throw new common_1.BadRequestException(`The ${REVIEW_WINDOW_DAYS}-day review window for this booking has closed`);
        }
        const reviewerRole = dto.reviewType === review_schema_1.ReviewType.STAY
            ? review_schema_1.ReviewerRole.GUEST
            : review_schema_1.ReviewerRole.HOST;
        const alreadyReviewed = await this.reviewModel.findOne({
            bookingId: new mongoose_2.Types.ObjectId(dto.bookingId),
            reviewerRole,
            isActive: true,
        });
        if (alreadyReviewed) {
            throw new common_1.BadRequestException(`You have already submitted a ${dto.reviewType} review for this booking`);
        }
        const publishDeadline = new Date(checkoutDate);
        publishDeadline.setDate(publishDeadline.getDate() + REVIEW_WINDOW_DAYS);
        const otherRole = reviewerRole === review_schema_1.ReviewerRole.GUEST
            ? review_schema_1.ReviewerRole.HOST
            : review_schema_1.ReviewerRole.GUEST;
        const otherReview = await this.reviewModel.findOne({
            bookingId: new mongoose_2.Types.ObjectId(dto.bookingId),
            reviewerRole: otherRole,
            isActive: true,
        });
        const shouldPublishNow = !!otherReview;
        const propertyId = booking.propertyId?._id ?? booking.propertyId;
        const review = new this.reviewModel({
            userId: user._id,
            userName: user.name,
            reviewType: dto.reviewType,
            reviewerRole,
            propertyId: dto.reviewType === review_schema_1.ReviewType.STAY ? propertyId : undefined,
            bookingId: new mongoose_2.Types.ObjectId(dto.bookingId),
            reviewedUserId: dto.reviewType === review_schema_1.ReviewType.GUEST
                ? booking.guestId
                : undefined,
            rating: dto.rating,
            staySubRatings: dto.staySubRatings ?? {},
            guestSubRatings: dto.guestSubRatings ?? {},
            comment: dto.comment,
            images: dto.images ?? [],
            verified: true,
            bookingVerified: true,
            isPublished: shouldPublishNow,
            publishDeadline,
        });
        const saved = await review.save();
        if (shouldPublishNow && otherReview) {
            await this.reviewModel.findByIdAndUpdate(otherReview._id, { isPublished: true });
            if (otherReview.reviewType === review_schema_1.ReviewType.STAY && otherReview.propertyId) {
                await this.updatePropertyStayRating(otherReview.propertyId.toString());
            }
        }
        const bookingUpdate = {};
        if (dto.reviewType === review_schema_1.ReviewType.STAY)
            bookingUpdate.guestReviewLeft = true;
        if (dto.reviewType === review_schema_1.ReviewType.GUEST)
            bookingUpdate.hostReviewLeft = true;
        await this.bookingModel.findByIdAndUpdate(dto.bookingId, bookingUpdate);
        if (dto.reviewType === review_schema_1.ReviewType.STAY) {
            await this.updatePropertyStayRating(propertyId.toString());
        }
        this.logger.log(`Booking review created: ${saved._id} | booking: ${dto.bookingId} | ` +
            `role: ${reviewerRole} | published: ${shouldPublishNow}`);
        return saved;
    }
    async findAll(filters = {}, options = {}) {
        const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
        const skip = (page - 1) * limit;
        const query = { isActive: true, isPublished: true };
        if (filters.reviewType)
            query.reviewType = filters.reviewType;
        if (filters.propertyId)
            query.propertyId = new mongoose_2.Types.ObjectId(filters.propertyId);
        if (filters.agentId)
            query.agentId = new mongoose_2.Types.ObjectId(filters.agentId);
        if (filters.bookingId)
            query.bookingId = new mongoose_2.Types.ObjectId(filters.bookingId);
        if (filters.insightId)
            query.insightId = new mongoose_2.Types.ObjectId(filters.insightId);
        if (filters.reviewedUserId)
            query.reviewedUserId = new mongoose_2.Types.ObjectId(filters.reviewedUserId);
        if (filters.minRating || filters.maxRating) {
            query.rating = {};
            if (filters.minRating)
                query.rating.$gte = filters.minRating;
            if (filters.maxRating)
                query.rating.$lte = filters.maxRating;
        }
        if (typeof filters.verified === 'boolean')
            query.verified = filters.verified;
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const [reviews, total] = await Promise.all([
            this.reviewModel
                .find(query)
                .populate('userId', 'name profilePicture')
                .populate('respondedBy', 'name profilePicture')
                .populate('reviewedUserId', 'name profilePicture')
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .exec(),
            this.reviewModel.countDocuments(query),
        ]);
        const avgResult = await this.reviewModel.aggregate([
            { $match: query },
            { $group: { _id: null, avgRating: { $avg: '$rating' } } },
        ]);
        const averageRating = avgResult[0]
            ? Number(avgResult[0].avgRating.toFixed(1))
            : 0;
        return { reviews, total, page, totalPages: Math.ceil(total / limit), averageRating };
    }
    async getPropertyReviews(propertyId, options = {}) {
        if (!mongoose_2.Types.ObjectId.isValid(propertyId))
            throw new common_1.BadRequestException('Invalid property ID');
        const page = Math.max(1, Number(options.page) || 1);
        const limit = Math.min(Math.max(1, Number(options.limit) || 20), 50);
        const all = await this.reviewModel
            .find({ propertyId: new mongoose_2.Types.ObjectId(propertyId), isActive: true, isPublished: true })
            .populate('userId', 'name profilePicture createdAt')
            .populate('respondedBy', 'name profilePicture')
            .lean()
            .exec();
        const words = (0, review_topics_util_1.fold)(options.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
        const topic = (0, review_topics_util_1.isReviewTopic)(options.topic) ? options.topic : undefined;
        const matching = all.filter((r) => {
            if (topic && !(0, review_topics_util_1.topicsOf)(r.comment).includes(topic))
                return false;
            if (!words.length)
                return true;
            const text = (0, review_topics_util_1.fold)(r.comment);
            return words.every((w) => text.includes(w));
        });
        const time = (r) => new Date(r.createdAt).getTime() || 0;
        const sort = options.sort ?? (options.sortBy === 'rating' ? (options.sortOrder === 'asc' ? 'lowest' : 'highest') : 'relevant');
        const detailed = (r) => (String(r.comment ?? '').trim().length >= 80 ? 1 : 0);
        matching.sort((a, b) => {
            if (sort === 'recent')
                return time(b) - time(a);
            if (sort === 'highest')
                return b.rating - a.rating || time(b) - time(a);
            if (sort === 'lowest')
                return a.rating - b.rating || time(b) - time(a);
            return detailed(b) - detailed(a) || time(b) - time(a);
        });
        const pageItems = matching.slice((page - 1) * limit, page * limit);
        await this.attachStays(pageItems);
        const averageRating = all.length ? Number((all.reduce((s, r) => s + (r.rating || 0), 0) / all.length).toFixed(2)) : 0;
        return { reviews: pageItems, total: matching.length, page, totalPages: Math.ceil(matching.length / limit), averageRating };
    }
    async attachStays(reviews) {
        const ids = reviews.map((r) => r.bookingId).filter((id) => id && mongoose_2.Types.ObjectId.isValid(String(id)));
        if (!ids.length)
            return;
        try {
            const bookings = await this.bookingModel.find({ _id: { $in: ids } }).select('nights roomId').lean().exec();
            const roomIds = bookings.map((b) => b.roomId).filter(Boolean);
            const rooms = roomIds.length && this.roomModel
                ? await this.roomModel.find({ _id: { $in: roomIds } }).select('name').lean().exec()
                : [];
            const roomName = new Map(rooms.map((x) => [String(x._id), x.name]));
            const byId = new Map(bookings.map((b) => [String(b._id), b]));
            for (const r of reviews) {
                const b = byId.get(String(r.bookingId));
                if (!b)
                    continue;
                r.stay = { nights: b.nights, ...(b.roomId && roomName.get(String(b.roomId)) ? { roomName: roomName.get(String(b.roomId)) } : {}) };
            }
        }
        catch (err) {
            this.logger.warn(`Stay details for reviews not loaded: ${err?.message}`);
        }
    }
    async getPropertyReviewStats(propertyId) {
        const reviews = await this.reviewModel
            .find({
            propertyId: new mongoose_2.Types.ObjectId(propertyId),
            isActive: true,
            isPublished: true,
        })
            .select('rating staySubRatings reviewType comment')
            .lean()
            .exec();
        const base = this.calculateReviewStats(reviews);
        const stayReviews = reviews.filter((r) => r.reviewType === review_schema_1.ReviewType.STAY);
        const subRatingAverages = this.calculateSubRatingAverages(stayReviews);
        const exact = reviews.length ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length : 0;
        return {
            ...base,
            subRatingAverages,
            average: Number(exact.toFixed(2)),
            count: base.totalReviews,
            distribution: base.ratingDistribution,
            subRatings: subRatingAverages,
            mentions: (0, review_topics_util_1.countMentions)(reviews.map((r) => r.comment)),
        };
    }
    async getHostStayReviews(hostId, page = 1, limit = 20, propertyId) {
        if (!mongoose_2.Types.ObjectId.isValid(hostId))
            throw new common_1.BadRequestException('Invalid user ID');
        const safeLimit = Math.min(Math.max(1, limit), 50);
        const props = await this.propertyModel
            .find({ ownerId: new mongoose_2.Types.ObjectId(hostId) })
            .select('_id title')
            .lean()
            .exec();
        const titles = new Map(props.map((p) => [String(p._id), p.title]));
        const ids = propertyId && mongoose_2.Types.ObjectId.isValid(propertyId)
            ? props.filter((p) => String(p._id) === propertyId).map((p) => p._id)
            : props.map((p) => p._id);
        const query = {
            isActive: true,
            isPublished: true,
            reviewType: review_schema_1.ReviewType.STAY,
            propertyId: { $in: ids },
        };
        const [reviews, total, all] = await Promise.all([
            this.reviewModel
                .find(query)
                .populate('userId', 'name profilePicture')
                .sort({ createdAt: -1 })
                .skip((Math.max(1, page) - 1) * safeLimit)
                .limit(safeLimit)
                .lean()
                .exec(),
            this.reviewModel.countDocuments(query),
            this.reviewModel.find(query).select('rating staySubRatings').lean().exec(),
        ]);
        const stats = this.calculateReviewStats(all);
        return {
            reviews: reviews.map((r) => ({ ...r, propertyTitle: titles.get(String(r.propertyId)) ?? null })),
            total,
            page: Math.max(1, page),
            totalPages: Math.ceil(total / safeLimit),
            averageRating: stats.averageRating,
            ratingDistribution: stats.ratingDistribution,
            subRatingAverages: this.calculateSubRatingAverages(all),
        };
    }
    async getInsightReviews(insightId, options = {}) {
        return this.findAll({ reviewType: review_schema_1.ReviewType.INSIGHT, insightId }, options);
    }
    async getAgentReviews(agentId, options = {}) {
        const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
        const skip = (page - 1) * limit;
        const properties = await this.propertyModel.find({
            $or: [{ agentId: new mongoose_2.Types.ObjectId(agentId) }, { ownerId: new mongoose_2.Types.ObjectId(agentId) }]
        }).select('_id').lean().exec();
        const propertyIds = properties.map(p => p._id);
        const query = {
            isActive: true,
            isPublished: true,
            $or: [
                { reviewType: review_schema_1.ReviewType.AGENT, agentId: new mongoose_2.Types.ObjectId(agentId) },
                { reviewType: review_schema_1.ReviewType.STAY, propertyId: { $in: propertyIds } },
                { reviewType: review_schema_1.ReviewType.GUEST, reviewedUserId: new mongoose_2.Types.ObjectId(agentId) }
            ]
        };
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const [reviews, total] = await Promise.all([
            this.reviewModel
                .find(query)
                .populate('userId', 'name profilePicture')
                .populate('respondedBy', 'name profilePicture')
                .populate('reviewedUserId', 'name profilePicture')
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .exec(),
            this.reviewModel.countDocuments(query),
        ]);
        const avgResult = await this.reviewModel.aggregate([
            { $match: query },
            { $group: { _id: null, avgRating: { $avg: '$rating' } } },
        ]);
        const averageRating = avgResult[0] ? Number(avgResult[0].avgRating.toFixed(1)) : 0;
        return { reviews, total, page, totalPages: Math.ceil(total / limit), averageRating };
    }
    async getAgentReviewStats(agentId) {
        const properties = await this.propertyModel.find({
            $or: [{ agentId: new mongoose_2.Types.ObjectId(agentId) }, { ownerId: new mongoose_2.Types.ObjectId(agentId) }]
        }).select('_id').lean().exec();
        const propertyIds = properties.map(p => p._id);
        const query = {
            isActive: true,
            isPublished: true,
            $or: [
                { reviewType: review_schema_1.ReviewType.AGENT, agentId: new mongoose_2.Types.ObjectId(agentId) },
                { reviewType: review_schema_1.ReviewType.STAY, propertyId: { $in: propertyIds } },
                { reviewType: review_schema_1.ReviewType.GUEST, reviewedUserId: new mongoose_2.Types.ObjectId(agentId) }
            ]
        };
        const reviews = await this.reviewModel
            .find(query)
            .select('rating')
            .lean()
            .exec();
        return this.calculateReviewStats(reviews);
    }
    async getGuestReviews(guestUserId, options = {}) {
        return this.findAll({ reviewType: review_schema_1.ReviewType.GUEST, reviewedUserId: guestUserId }, options);
    }
    async getBookingReviews(bookingId) {
        if (!mongoose_2.Types.ObjectId.isValid(bookingId)) {
            throw new common_1.BadRequestException('Invalid booking ID');
        }
        const find = (reviewerRole) => this.reviewModel
            .findOne({ bookingId: new mongoose_2.Types.ObjectId(bookingId), reviewerRole, isActive: true })
            .populate('userId', 'name profilePicture')
            .exec();
        const [stay, guest] = await Promise.all([find(review_schema_1.ReviewerRole.GUEST), find(review_schema_1.ReviewerRole.HOST)]);
        return {
            stayReview: stay?.isPublished ? stay : null,
            guestReview: guest?.isPublished ? guest : null,
            stayReviewSubmitted: !!stay,
            guestReviewSubmitted: !!guest,
        };
    }
    async findOne(id) {
        if (!mongoose_2.Types.ObjectId.isValid(id)) {
            throw new common_1.BadRequestException('Invalid review ID');
        }
        const review = await this.reviewModel
            .findById(id)
            .populate('userId', 'name profilePicture')
            .populate('propertyId', 'title images address')
            .populate('agentId', 'name profilePicture agency')
            .populate('respondedBy', 'name profilePicture')
            .populate('reviewedUserId', 'name profilePicture')
            .exec();
        if (!review || !review.isActive || !review.isPublished)
            throw new common_1.NotFoundException('Review not found');
        return review;
    }
    async getUserReviews(userId, options = {}) {
        const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = options;
        const skip = (page - 1) * limit;
        const query = { userId: new mongoose_2.Types.ObjectId(userId), isActive: true };
        const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const [reviews, total] = await Promise.all([
            this.reviewModel
                .find(query)
                .populate('propertyId', 'title images address')
                .populate('agentId', 'name profilePicture agency')
                .sort(sort).skip(skip).limit(limit)
                .exec(),
            this.reviewModel.countDocuments(query),
        ]);
        return { reviews, total, page, totalPages: Math.ceil(total / limit) };
    }
    async update(id, dto, user) {
        const review = await this.reviewModel.findById(id);
        if (!review)
            throw new common_1.NotFoundException('Review not found');
        if (review.userId.toString() !== user._id.toString()) {
            throw new common_1.ForbiddenException('You can only update your own reviews');
        }
        if (review.bookingId && review.isPublished) {
            throw new common_1.BadRequestException('Stay reviews can no longer be edited once they are published');
        }
        if (dto.rating)
            review.rating = dto.rating;
        if (dto.comment)
            review.comment = dto.comment;
        if (dto.images)
            review.images = dto.images;
        if (dto.staySubRatings)
            review.staySubRatings = dto.staySubRatings;
        if (dto.guestSubRatings)
            review.guestSubRatings = dto.guestSubRatings;
        await review.save();
        if (dto.rating) {
            if (review.propertyId)
                await this.updatePropertyRating(review.propertyId.toString());
            if (review.agentId)
                await this.updateAgentRating(review.agentId.toString());
            if (review.reviewType === review_schema_1.ReviewType.STAY && review.propertyId) {
                await this.updatePropertyStayRating(review.propertyId.toString());
            }
        }
        return review;
    }
    async respondToReview(id, dto, user) {
        const review = await this.reviewModel.findById(id);
        if (!review)
            throw new common_1.NotFoundException('Review not found');
        const canRespond = user.role === user_schema_1.UserRole.ADMIN ||
            (review.agentId?.toString() === user._id.toString()) ||
            (review.reviewType === review_schema_1.ReviewType.STAY && await this.isPropertyHost(review, user));
        if (!canRespond) {
            throw new common_1.ForbiddenException('You can only respond to reviews about yourself or your properties');
        }
        if (review.response && user.role !== user_schema_1.UserRole.ADMIN) {
            throw new common_1.ConflictException({ message: 'You already replied to this review', code: 'ALREADY_REPLIED' });
        }
        const text = String(dto.response ?? '').trim();
        if (text.length < 2 || text.length > 1000) {
            throw new common_1.BadRequestException('A reply must be between 2 and 1000 characters');
        }
        review.response = text;
        review.respondedBy = user._id;
        review.respondedAt = new Date();
        await review.save();
        return review;
    }
    async markAsHelpful(id, user) {
        const review = await this.reviewModel.findById(id);
        if (!review)
            throw new common_1.NotFoundException('Review not found');
        const userId = user._id;
        const helpfulBy = review.helpfulBy ?? [];
        const helpfulCount = typeof review.helpfulCount === 'number' ? review.helpfulCount : 0;
        const alreadyMarked = helpfulBy.some((hId) => hId.toString() === userId.toString());
        if (alreadyMarked) {
            review.helpfulBy = helpfulBy.filter((hId) => hId.toString() !== userId.toString());
            review.helpfulCount = Math.max(0, helpfulCount - 1);
        }
        else {
            review.helpfulBy = [...helpfulBy, userId];
            review.helpfulCount = helpfulCount + 1;
        }
        await review.save();
        return review;
    }
    async remove(id, user) {
        const review = await this.reviewModel.findById(id);
        if (!review)
            throw new common_1.NotFoundException('Review not found');
        const canDelete = user.role === user_schema_1.UserRole.ADMIN ||
            review.userId.toString() === user._id.toString();
        if (!canDelete)
            throw new common_1.ForbiddenException('You can only delete your own reviews');
        review.isActive = false;
        await review.save();
        if (review.propertyId)
            await this.updatePropertyRating(review.propertyId.toString());
        if (review.agentId)
            await this.updateAgentRating(review.agentId.toString());
    }
    async publishExpiredReviews() {
        const filter = {
            isPublished: false,
            publishDeadline: { $lte: new Date() },
            isActive: true,
            bookingId: { $exists: true },
        };
        const affected = await this.reviewModel
            .find({ ...filter, reviewType: review_schema_1.ReviewType.STAY })
            .distinct('propertyId');
        const result = await this.reviewModel.updateMany(filter, { $set: { isPublished: true } });
        const published = result.modifiedCount;
        if (published > 0) {
            this.logger.log(`Force-published ${published} expired booking review(s)`);
            for (const propertyId of affected) {
                if (propertyId)
                    await this.updatePropertyStayRating(String(propertyId));
            }
        }
        return published;
    }
    async checkExistingReview(userId, propertyId, agentId) {
        const query = { userId, isActive: true };
        if (propertyId)
            query.propertyId = new mongoose_2.Types.ObjectId(propertyId);
        if (agentId)
            query.agentId = new mongoose_2.Types.ObjectId(agentId);
        return this.reviewModel.findOne(query).exec();
    }
    calculateReviewStats(reviews) {
        const totalReviews = reviews.length;
        const averageRating = totalReviews > 0
            ? reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews
            : 0;
        const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        reviews.forEach((r) => {
            ratingDistribution[r.rating] = (ratingDistribution[r.rating] ?? 0) + 1;
        });
        return {
            averageRating: Number(averageRating.toFixed(1)),
            totalReviews,
            ratingDistribution,
        };
    }
    calculateSubRatingAverages(stayReviews) {
        const categories = ['cleanliness', 'accuracy', 'checkIn', 'communication', 'location', 'value'];
        const result = {};
        categories.forEach((cat) => {
            const values = stayReviews
                .map((r) => r.staySubRatings?.[cat])
                .filter((v) => typeof v === 'number');
            if (values.length > 0) {
                result[cat] = Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1));
            }
        });
        return result;
    }
    async updatePropertyRating(propertyId) {
        try {
            const stats = await this.getPropertyReviewStats(propertyId);
            await this.propertyModel.findByIdAndUpdate(propertyId, {
                averageRating: stats.averageRating,
                reviewCount: stats.totalReviews,
            });
        }
        catch (error) {
            this.logger.error(`Failed to update property rating for ${propertyId}:`, error);
        }
    }
    async updatePropertyStayRating(propertyId) {
        try {
            const stayReviews = await this.reviewModel
                .find({
                propertyId: new mongoose_2.Types.ObjectId(propertyId),
                reviewType: review_schema_1.ReviewType.STAY,
                isActive: true,
                isPublished: true,
            })
                .select('rating staySubRatings')
                .lean()
                .exec();
            if (stayReviews.length === 0)
                return;
            const subAverages = this.calculateSubRatingAverages(stayReviews);
            const overallAvg = Number((stayReviews.reduce((a, r) => a + r.rating, 0) / stayReviews.length).toFixed(1));
            await this.propertyModel.findByIdAndUpdate(propertyId, {
                averageRating: overallAvg,
                reviewCount: stayReviews.length,
                stayRatingBreakdown: subAverages,
            });
        }
        catch (error) {
            this.logger.error(`Failed to update stay rating for property ${propertyId}:`, error);
        }
    }
    async updateAgentRating(agentId) {
        try {
            const stats = await this.getAgentReviewStats(agentId);
            await this.userModel.findByIdAndUpdate(agentId, {
                averageRating: stats.averageRating,
                reviewCount: stats.totalReviews,
            });
        }
        catch (error) {
            this.logger.error(`Failed to update agent rating for ${agentId}:`, error);
        }
    }
    async isPropertyHost(review, user) {
        if (!review.propertyId)
            return false;
        const property = await this.propertyModel
            .findById(review.propertyId)
            .select('ownerId agentId')
            .lean()
            .exec();
        if (!property)
            return false;
        return (property.ownerId?.toString() === user._id.toString() ||
            property.agentId?.toString() === user._id.toString());
    }
};
exports.ReviewsService = ReviewsService;
exports.ReviewsService = ReviewsService = ReviewsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(review_schema_1.Review.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __param(2, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(3, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __param(4, (0, mongoose_1.InjectModel)(appointment_schema_1.Appointment.name)),
    __param(5, (0, mongoose_1.InjectModel)(digital_lease_schema_1.DigitalLease.name)),
    __param(6, (0, common_1.Optional)()),
    __param(6, (0, mongoose_1.InjectModel)(room_schema_1.Room.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, typeof (_e = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _e : Object, typeof (_f = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _f : Object, typeof (_g = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _g : Object])
], ReviewsService);
//# sourceMappingURL=reviews.service.js.map