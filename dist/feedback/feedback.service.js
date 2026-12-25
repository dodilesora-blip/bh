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
var FeedbackService_1;
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeedbackService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const feedback_schema_1 = require("./feedback.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const CATEGORY_LABEL = { suggestion: 'Suggestion', bug: 'Bug', other: 'Other' };
const RATING_LABEL = { 1: '🙁', 2: '😐', 3: '🙂' };
let FeedbackService = FeedbackService_1 = class FeedbackService {
    feedbackModel;
    notifications;
    logger = new common_1.Logger(FeedbackService_1.name);
    constructor(feedbackModel, notifications) {
        this.feedbackModel = feedbackModel;
        this.notifications = notifications;
    }
    async create(input, user) {
        const userId = user?._id && mongoose_2.Types.ObjectId.isValid(String(user._id)) ? new mongoose_2.Types.ObjectId(String(user._id)) : undefined;
        const text = input.message.trim();
        const saved = await this.feedbackModel.create({
            userId,
            rating: input.rating,
            category: input.category ?? 'suggestion',
            message: text,
            device: input.device,
        });
        const from = user?.name ? user.name : 'A visitor (not logged in)';
        const mood = input.rating ? `${RATING_LABEL[input.rating]} ` : '';
        try {
            await this.notifications.notifyAdmins({
                title: `${mood}App feedback: ${CATEGORY_LABEL[input.category ?? 'suggestion'] ?? 'Other'}`,
                message: `${from}: ${text.length > 300 ? `${text.slice(0, 297)}…` : text}${input.device ? ` (${input.device})` : ''}`,
                metadata: { feedbackId: String(saved._id), kind: 'app_feedback' },
            });
        }
        catch (err) {
            this.logger.warn(`Feedback ${saved._id} saved, but admins weren't notified: ${err?.message}`);
        }
        return { received: true };
    }
};
exports.FeedbackService = FeedbackService;
exports.FeedbackService = FeedbackService = FeedbackService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(feedback_schema_1.Feedback.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, notifications_service_1.NotificationsService])
], FeedbackService);
//# sourceMappingURL=feedback.service.js.map