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
var TrustService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrustService = exports.ID_MAX_BYTES = exports.ID_MIME_TYPES = exports.ID_DOCUMENT_TYPES = void 0;
const team_areas_1 = require("../auth/team-areas");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const schedule_1 = require("@nestjs/schedule");
const mongoose_2 = require("mongoose");
const cloudinary_1 = require("cloudinary");
const user_schema_1 = require("../users/schemas/user.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const review_schema_1 = require("../reviews/schemas/review.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
exports.ID_DOCUMENT_TYPES = ['national_id', 'passport', 'residence_permit', 'driving_licence'];
exports.ID_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
exports.ID_MAX_BYTES = 10 * 1024 * 1024;
const identity_util_1 = require("../common/identity.util");
let TrustService = class TrustService {
    static { TrustService_1 = this; }
    userModel;
    bookingModel;
    reviewModel;
    notifications;
    logger = new common_1.Logger(TrustService_1.name);
    constructor(userModel, bookingModel, reviewModel, notifications) {
        this.userModel = userModel;
        this.bookingModel = bookingModel;
        this.reviewModel = reviewModel;
        this.notifications = notifications;
    }
    static isVerified(u) {
        return (0, identity_util_1.isIdentityVerified)(u);
    }
    async getMyIdentity(userId) {
        const u = await this.userModel
            .findById(userId)
            .select('identityVerification hostProfile.verificationStatus')
            .lean()
            .exec();
        if (!u)
            throw new common_1.NotFoundException('User not found');
        if (TrustService_1.isVerified(u)) {
            return { status: 'verified', documentType: u.identityVerification?.documentType, reviewedAt: u.identityVerification?.reviewedAt };
        }
        const iv = u.identityVerification ?? {};
        return {
            status: iv.status ?? 'unverified',
            documentType: iv.documentType,
            submittedAt: iv.submittedAt,
            reviewedAt: iv.reviewedAt,
            rejectionReason: iv.status === 'rejected' ? iv.rejectionReason : undefined,
        };
    }
    async submitIdentity(userId, buffer, documentType) {
        const u = await this.userModel.findById(userId).select('identityVerification hostProfile.verificationStatus').lean().exec();
        if (!u)
            throw new common_1.NotFoundException('User not found');
        if (TrustService_1.isVerified(u))
            throw new common_1.BadRequestException('Your identity is already verified');
        const upload = await new Promise((resolve, reject) => {
            const stream = cloudinary_1.v2.uploader.upload_stream({ folder: 'horohouse/identity', resource_type: 'image', type: 'authenticated' }, (err, result) => (err ? reject(err) : resolve(result)));
            stream.end(buffer);
        });
        const previous = u.identityVerification?.documentPublicId;
        await this.userModel.updateOne({ _id: userId }, {
            $set: {
                identityVerification: {
                    status: 'pending',
                    documentType,
                    documentPublicId: upload.public_id,
                    submittedAt: new Date(),
                },
            },
        });
        if (previous && previous !== upload.public_id) {
            cloudinary_1.v2.uploader.destroy(previous, { type: 'authenticated', resource_type: 'image' }).catch(() => undefined);
        }
        this.notifications
            ?.notifyAdmins({
            title: 'Identity to review',
            message: 'A user uploaded an ID document for verification.',
            link: '/admin/identity',
            metadata: { userId },
        })
            .catch(() => undefined);
        return this.getMyIdentity(userId);
    }
    async listPending(page = 1, limit = 20) {
        const safeLimit = Math.min(Math.max(1, limit), 100);
        const query = { 'identityVerification.status': 'pending' };
        const [items, total] = await Promise.all([
            this.userModel
                .find(query)
                .select('name email phoneNumber profilePicture role identityVerification.documentType identityVerification.submittedAt createdAt')
                .sort({ 'identityVerification.submittedAt': 1 })
                .skip((Math.max(1, page) - 1) * safeLimit)
                .limit(safeLimit)
                .lean()
                .exec(),
            this.userModel.countDocuments(query),
        ]);
        return { items, total, page: Math.max(1, page), totalPages: Math.ceil(total / safeLimit) };
    }
    async documentUrl(userId) {
        if (!mongoose_2.Types.ObjectId.isValid(userId))
            throw new common_1.BadRequestException('Invalid user ID');
        const u = await this.userModel.findById(userId).select('identityVerification.documentPublicId').lean().exec();
        const publicId = u?.identityVerification?.documentPublicId;
        if (!publicId)
            throw new common_1.NotFoundException('No ID document on file');
        return {
            url: cloudinary_1.v2.url(publicId, {
                type: 'authenticated',
                resource_type: 'image',
                sign_url: true,
                secure: true,
                expires_at: Math.floor(Date.now() / 1000) + 600,
            }),
        };
    }
    static ID_PHOTO_DAYS = 30;
    async deleteOldIdPhotos(now = new Date()) {
        const before = new Date(now.getTime() - TrustService_1.ID_PHOTO_DAYS * 86_400_000);
        const destroy = async (publicId) => {
            await cloudinary_1.v2.uploader.destroy(publicId, { type: 'authenticated', resource_type: 'image' }).catch(() => undefined);
            await cloudinary_1.v2.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => undefined);
        };
        let removed = 0;
        const checked = await this.userModel
            .find({
            'identityVerification.documentPublicId': { $exists: true, $nin: [null, ''] },
            'identityVerification.status': { $in: ['verified', 'rejected'] },
            'identityVerification.reviewedAt': { $lt: before },
        })
            .select('identityVerification.documentPublicId')
            .limit(500)
            .lean()
            .exec();
        for (const u of checked) {
            await destroy(u.identityVerification.documentPublicId);
            await this.userModel.updateOne({ _id: u._id }, { $unset: { 'identityVerification.documentPublicId': 1 } }).exec();
            removed++;
        }
        const hosts = await this.userModel
            .find({
            'hostProfile.governmentIdPublicId': { $exists: true, $nin: [null, ''] },
            'hostProfile.verificationStatus': { $in: ['verified', 'rejected'] },
            'hostProfile.verificationReviewedAt': { $lt: before },
        })
            .select('hostProfile.governmentIdPublicId')
            .limit(500)
            .lean()
            .exec();
        for (const u of hosts) {
            await destroy(u.hostProfile.governmentIdPublicId);
            await this.userModel
                .updateOne({ _id: u._id }, { $unset: { 'hostProfile.governmentIdPublicId': 1, 'hostProfile.governmentIdUrl': 1 } })
                .exec();
            removed++;
        }
        let students = [];
        try {
            const profiles = this.userModel.db.model('StudentProfile');
            students = await profiles
                .find({
                studentIdPublicId: { $exists: true, $nin: [null, ''] },
                verificationStatus: { $in: ['verified', 'rejected'] },
                verificationReviewedAt: { $lt: before },
            })
                .select('studentIdPublicId userId')
                .limit(500)
                .lean()
                .exec();
            for (const p of students) {
                await destroy(p.studentIdPublicId);
                await profiles.updateOne({ _id: p._id }, { $unset: { studentIdPublicId: 1, studentIdUrl: 1 } }).exec();
                await this.userModel
                    .updateOne({ _id: p.userId }, { $unset: { 'studentProfile.studentIdPublicId': 1, 'studentProfile.studentIdUrl': 1 } })
                    .exec();
                removed++;
            }
        }
        catch (e) {
            this.logger.warn(`Student cards not cleaned: ${e?.message}`);
        }
        if (removed)
            this.logger.log(`ID photos deleted ${TrustService_1.ID_PHOTO_DAYS} days after the decision: ${removed}`);
        return removed;
    }
    async review(userId, approve, reason, admin) {
        if (!(0, team_areas_1.hasArea)(admin, 'verification'))
            throw new common_1.ForbiddenException('You need the "Verification" access for this');
        if (admin.role !== user_schema_1.UserRole.ADMIN && String(admin._id) === String(userId))
            throw new common_1.ForbiddenException('Someone else on the team has to check your own papers');
        if (!mongoose_2.Types.ObjectId.isValid(userId))
            throw new common_1.BadRequestException('Invalid user ID');
        const u = await this.userModel.findById(userId).select('identityVerification').lean().exec();
        if (!u?.identityVerification?.documentPublicId)
            throw new common_1.NotFoundException('No ID document on file');
        if (!approve && !reason?.trim())
            throw new common_1.BadRequestException('Give a reason so the user knows what to fix');
        await this.userModel.updateOne({ _id: userId }, {
            $set: {
                'identityVerification.status': approve ? 'verified' : 'rejected',
                'identityVerification.reviewedAt': new Date(),
                'identityVerification.rejectionReason': approve ? null : reason.trim().slice(0, 300),
            },
        });
        this.notifications
            ?.create({
            userId,
            type: notification_schema_1.NotificationType.SYSTEM,
            title: approve ? 'Your identity is verified ✅' : 'We could not verify your ID',
            message: approve
                ? 'Hosts now see a verified badge on your profile.'
                : `Reason: ${reason.trim().slice(0, 200)}. You can upload a new photo.`,
            fr: { title: approve ? 'Votre identité est vérifiée ✅' : "Nous n'avons pas pu vérifier votre pièce d'identité", message: approve ? 'Les hôtes voient maintenant un badge vérifié sur votre profil.' : `Motif : ${reason.trim().slice(0, 200)}. Vous pouvez envoyer une nouvelle photo.` },
            link: '/profile/verify-identity',
        })
            .catch((e) => this.logger.warn(`identity notification failed: ${e?.message}`));
        return this.getMyIdentity(userId);
    }
    async guestProfile(guestId, requester) {
        if (!mongoose_2.Types.ObjectId.isValid(guestId))
            throw new common_1.BadRequestException('Invalid guest ID');
        const isAdmin = requester.role === user_schema_1.UserRole.ADMIN;
        if (!isAdmin) {
            const link = await this.bookingModel.exists({
                guestId: new mongoose_2.Types.ObjectId(guestId),
                hostId: requester._id,
            });
            if (!link)
                throw new common_1.ForbiddenException('You can only see guests who booked or asked to book your place');
        }
        const u = await this.userModel
            .findById(guestId)
            .select('name profilePicture createdAt languages emailVerified phoneVerified identityVerification.status hostProfile.verificationStatus')
            .lean()
            .exec();
        if (!u)
            throw new common_1.NotFoundException('Guest not found');
        const gid = new mongoose_2.Types.ObjectId(guestId);
        const yearAgo = new Date(Date.now() - 365 * 86_400_000);
        const [completedStays, guestCancellations, ratingAgg, reviews] = await Promise.all([
            this.bookingModel.countDocuments({ guestId: gid, status: booking_schema_1.BookingStatus.COMPLETED }),
            this.bookingModel.countDocuments({
                guestId: gid,
                status: booking_schema_1.BookingStatus.CANCELLED,
                'cancellation.cancelledBy': 'guest',
                'cancellation.cancelledAt': { $gte: yearAgo },
            }),
            this.reviewModel.aggregate([
                { $match: { reviewType: review_schema_1.ReviewType.GUEST, reviewedUserId: gid, isPublished: true, isActive: { $ne: false } } },
                { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
            ]),
            this.reviewModel
                .find({ reviewType: review_schema_1.ReviewType.GUEST, reviewedUserId: gid, isPublished: true, isActive: { $ne: false } })
                .select('userName rating comment guestSubRatings createdAt')
                .sort({ createdAt: -1 })
                .limit(5)
                .lean()
                .exec(),
        ]);
        const firstName = String(u.name ?? '').trim().split(/\s+/)[0] || 'Guest';
        return {
            id: String(u._id),
            firstName,
            profilePicture: u.profilePicture ?? null,
            memberSince: u.createdAt ?? null,
            languages: Array.isArray(u.languages) ? u.languages : [],
            verifications: {
                email: !!u.emailVerified,
                phone: !!u.phoneVerified,
                identity: TrustService_1.isVerified(u),
            },
            completedStays,
            guestCancellations12m: guestCancellations,
            rating: ratingAgg[0] ? Math.round(ratingAgg[0].avg * 100) / 100 : null,
            reviewCount: ratingAgg[0]?.count ?? 0,
            reviews: reviews.map((r) => ({
                hostFirstName: String(r.userName ?? '').trim().split(/\s+/)[0] || 'Host',
                rating: r.rating,
                comment: r.comment ?? '',
                subRatings: r.guestSubRatings ?? null,
                createdAt: r.createdAt,
            })),
        };
    }
};
exports.TrustService = TrustService;
__decorate([
    (0, schedule_1.Cron)('0 3 * * *', { timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], TrustService.prototype, "deleteOldIdPhotos", null);
exports.TrustService = TrustService = TrustService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(booking_schema_1.Booking.name)),
    __param(2, (0, mongoose_1.InjectModel)(review_schema_1.Review.name)),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, notifications_service_1.NotificationsService])
], TrustService);
//# sourceMappingURL=trust.service.js.map