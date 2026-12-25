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
var ComebackScheduler_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComebackScheduler = exports.COMEBACK_TEXT = void 0;
exports.comebackMessage = comebackMessage;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const user_schema_1 = require("../users/schemas/user.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const push_notifications_service_1 = require("./push-notifications.service");
const BATCH = 500;
const DAY = 24 * 3600_000;
const NEW_HOMES_MIN = 3;
exports.COMEBACK_TEXT = {
    en: {
        unreadTitle: (n) => (n === 1 ? 'You have an unread message' : `You have ${n} unread messages`),
        unreadBody: 'Someone is waiting for your answer on HoroHouse.',
        newTitle: (n, c) => `${n} new homes in ${c}`,
        newBody: 'Listed since your last visit. Take a look before they’re gone.',
        generic: [
            { title: 'Your next place is waiting', body: 'New homes are added every day. Come and see what’s new.' },
            { title: 'Planning a trip or a move?', body: 'Find a room, an apartment or a hall in a few taps.' },
            { title: 'It’s been a few days', body: 'See the homes and halls added near you.' },
        ],
    },
    fr: {
        unreadTitle: (n) => (n === 1 ? 'Vous avez un message non lu' : `Vous avez ${n} messages non lus`),
        unreadBody: 'Quelqu’un attend votre réponse sur HoroHouse.',
        newTitle: (n, c) => `${n} nouveaux logements à ${c}`,
        newBody: 'Publiés depuis votre dernière visite. Jetez un œil avant qu’ils partent.',
        generic: [
            { title: 'Votre prochain logement vous attend', body: 'De nouveaux logements arrivent chaque jour. Venez voir les nouveautés.' },
            { title: 'Un voyage ou un déménagement en vue ?', body: 'Trouvez une chambre, un appartement ou une salle en quelques secondes.' },
            { title: 'Ça fait quelques jours', body: 'Découvrez les logements et les salles ajoutés près de chez vous.' },
        ],
    },
};
function comebackMessage(lang, facts) {
    const t = exports.COMEBACK_TEXT[lang];
    if (facts.unread > 0)
        return { title: t.unreadTitle(facts.unread), body: t.unreadBody, route: '/inbox', kind: 'unread' };
    if (facts.city && facts.newHomes >= NEW_HOMES_MIN) {
        return { title: t.newTitle(facts.newHomes, facts.city), body: t.newBody, route: '/', kind: 'new_homes' };
    }
    const g = t.generic[Math.abs(facts.seed) % t.generic.length];
    return { ...g, route: '/', kind: 'generic' };
}
let ComebackScheduler = ComebackScheduler_1 = class ComebackScheduler {
    userModel;
    propertyModel;
    push;
    logger = new common_1.Logger(ComebackScheduler_1.name);
    running = false;
    constructor(userModel, propertyModel, push) {
        this.userModel = userModel;
        this.propertyModel = propertyModel;
        this.push = push;
    }
    async run() {
        if ((process.env.COMEBACK_PUSHES ?? '').toLowerCase() === 'off')
            return;
        if (this.running)
            return;
        this.running = true;
        try {
            const sent = await this.sendBatch();
            if (sent)
                this.logger.log(`Comeback pushes sent: ${sent}`);
        }
        catch (err) {
            this.logger.error(`Comeback pushes failed: ${err?.message}`);
        }
        finally {
            this.running = false;
        }
    }
    async sendBatch(now = new Date()) {
        const afterDays = Math.max(1, Number(process.env.COMEBACK_AFTER_DAYS) || 3);
        const seenBefore = new Date(now.getTime() - afterDays * DAY);
        const seenAfter = new Date(now.getTime() - (afterDays + 4) * DAY);
        const listingNudgeSince = new Date(now.getTime() - DAY);
        const users = await this.userModel.aggregate([
            {
                $match: {
                    isActive: { $ne: false },
                    pushNotifications: { $ne: false },
                    'notificationPrefs.offers': { $ne: false },
                    'pushTokens.0': { $exists: true },
                    'sessions.0': { $exists: true },
                    $or: [{ lastListingNudgeAt: { $exists: false } }, { lastListingNudgeAt: { $lt: listingNudgeSince } }],
                },
            },
            { $addFields: { lastSeen: { $max: '$sessions.lastActive' } } },
            { $match: { lastSeen: { $lte: seenBefore, $gte: seenAfter } } },
            {
                $match: {
                    $expr: {
                        $or: [
                            { $eq: [{ $ifNull: ['$lastComebackPushAt', null] }, null] },
                            { $lt: ['$lastComebackPushAt', '$lastSeen'] },
                        ],
                    },
                },
            },
            { $project: { _id: 1, lastSeen: 1, appLanguage: 1, city: 1 } },
            { $limit: BATCH },
        ]);
        if (!users.length)
            return 0;
        let sent = 0;
        for (const u of users) {
            try {
                if (await this.sendOne(u, now))
                    sent++;
            }
            catch (err) {
                this.logger.warn(`Comeback push for ${u._id} failed: ${err?.message}`);
            }
        }
        return sent;
    }
    async sendOne(u, now) {
        const userId = new mongoose_2.Types.ObjectId(String(u._id));
        const lastSeen = new Date(u.lastSeen);
        const claimed = await this.userModel.updateOne({ _id: userId, $or: [{ lastComebackPushAt: { $exists: false } }, { lastComebackPushAt: { $lt: lastSeen } }] }, { $set: { lastComebackPushAt: now } });
        if (!claimed.modifiedCount)
            return false;
        const city = typeof u.city === 'string' && u.city.trim() ? u.city.trim() : undefined;
        const [unread, newHomes] = await Promise.all([this.unreadMessages(userId), city ? this.newHomesIn(city, lastSeen, userId) : 0]);
        const lang = u.appLanguage === 'en' ? 'en' : 'fr';
        const msg = comebackMessage(lang, { unread, newHomes, city, seed: Math.floor(now.getTime() / DAY) + userId.getTimestamp().getTime() });
        await this.push.sendToUser(String(userId), {
            title: msg.title,
            body: msg.body,
            data: { route: msg.route, type: 'comeback', kind: msg.kind },
        });
        return true;
    }
    async unreadMessages(userId) {
        const Conversation = this.userModel.db.models.Conversation;
        if (!Conversation)
            return 0;
        const [row] = await Conversation.aggregate([
            { $match: { 'participants.userId': userId } },
            { $unwind: '$participants' },
            { $match: { 'participants.userId': userId } },
            { $group: { _id: null, n: { $sum: { $ifNull: ['$participants.unreadCount', 0] } } } },
        ]);
        return Number(row?.n) || 0;
    }
    newHomesIn(city, since, userId) {
        const exact = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
        return this.propertyModel.countDocuments({
            city: exact,
            isActive: true,
            approvalStatus: property_schema_1.ApprovalStatus.APPROVED,
            createdAt: { $gt: since },
            ownerId: { $ne: userId },
        });
    }
};
exports.ComebackScheduler = ComebackScheduler;
__decorate([
    (0, schedule_1.Cron)('0 11 * * *', { name: 'comeback-pushes', timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ComebackScheduler.prototype, "run", null);
exports.ComebackScheduler = ComebackScheduler = ComebackScheduler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, push_notifications_service_1.PushNotificationsService])
], ComebackScheduler);
//# sourceMappingURL=comeback.scheduler.js.map