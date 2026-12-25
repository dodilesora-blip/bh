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
var BroadcastService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BroadcastService = exports.REAL_EMAIL = void 0;
const crypto_1 = require("crypto");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const schedule_1 = require("@nestjs/schedule");
const mongoose_2 = require("mongoose");
const email_service_1 = require("../email/email.service");
const user_schema_1 = require("../users/schemas/user.schema");
const admin_send_notification_dto_1 = require("./dto/admin-send-notification.dto");
const notifications_gateway_1 = require("./notifications.gateway");
const push_notifications_service_1 = require("./push-notifications.service");
const broadcast_schema_1 = require("./schemas/broadcast.schema");
const notification_schema_1 = require("./schemas/notification.schema");
const LOCK_MS = 3 * 60_000;
const MIN = 60_000;
const SAME_MS = 30 * MIN;
const GIVE_UP_MS = 3 * 24 * 60 * MIN;
const GIVE_UP_EMAIL_MS = 14 * 24 * 60 * MIN;
const MAX_TRIES = 12;
exports.REAL_EMAIL = [
    { email: { $regex: /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i } },
    { email: { $not: /@(example\.(com|org|net)|[^@]*\.(test|invalid|example|local|localhost))$/i } },
];
class Stopped extends Error {
}
class Later extends Error {
    why;
    ms;
    constructor(why, ms) {
        super(why);
        this.why = why;
        this.ms = ms;
    }
}
let BroadcastService = BroadcastService_1 = class BroadcastService {
    broadcasts;
    users;
    notifications;
    gateway;
    push;
    email;
    config;
    logger = new common_1.Logger(BroadcastService_1.name);
    pause = (ms) => new Promise((r) => setTimeout(r, ms));
    running = false;
    constructor(broadcasts, users, notifications, gateway, push, email, config) {
        this.broadcasts = broadcasts;
        this.users = users;
        this.notifications = notifications;
        this.gateway = gateway;
        this.push = push;
        this.email = email;
        this.config = config;
    }
    get site() {
        return this.config.get('FRONTEND_URL', 'https://horohouse.com');
    }
    who(b) {
        const open = { isActive: { $ne: false }, deletedAt: null };
        if (b.target === admin_send_notification_dto_1.AdminNotifTarget.ALL)
            return open;
        if (b.target === admin_send_notification_dto_1.AdminNotifTarget.ROLE) {
            if (!b.role)
                throw new common_1.BadRequestException('Role is required when target is "role"');
            return { ...open, role: b.role };
        }
        const ids = (b.userIds ?? []).filter((i) => mongoose_2.Types.ObjectId.isValid(String(i))).map((i) => new mongoose_2.Types.ObjectId(String(i)));
        if (!ids.length)
            throw new common_1.BadRequestException('userIds required when target is "users"');
        return { ...open, _id: { $in: ids } };
    }
    withPhone(who) {
        return { ...who, 'pushTokens.0': { $exists: true }, pushNotifications: { $ne: false } };
    }
    withEmail(who) {
        return { ...who, emailNotifications: { $ne: false }, $and: exports.REAL_EMAIL };
    }
    async audience(dto) {
        const who = this.who(dto);
        const [people, emails, tokens] = await Promise.all([
            this.users.countDocuments(who),
            this.users.countDocuments(this.withEmail(who)),
            this.users.distinct('pushTokens.token', this.withPhone(who)),
        ]);
        return { people, phones: tokens.length, emails };
    }
    async start(adminId, dto) {
        const channel = dto.channel ?? admin_send_notification_dto_1.AdminNotifChannel.PUSH;
        const link = dto.link || undefined;
        const userIds = dto.target === admin_send_notification_dto_1.AdminNotifTarget.USERS ? (dto.userIds ?? []).filter((i) => mongoose_2.Types.ObjectId.isValid(i)).map((i) => new mongoose_2.Types.ObjectId(i)) : undefined;
        const twin = await this.broadcasts.findOne(dto.requestId
            ? { requestId: dto.requestId }
            : { title: dto.title, message: dto.message, target: dto.target, role: dto.role ?? null, channel, site: this.site, status: { $in: ['sending', 'waiting', 'done'] }, createdAt: { $gt: new Date(Date.now() - SAME_MS) }, ...(userIds && { userIds }) }).lean();
        if (twin)
            return this.view(twin, true);
        const reach = await this.audience(dto);
        const usesPhone = channel !== admin_send_notification_dto_1.AdminNotifChannel.EMAIL;
        const usesEmail = channel !== admin_send_notification_dto_1.AdminNotifChannel.PUSH;
        let made;
        try {
            made = await this.broadcasts.create({
                requestId: dto.requestId, site: this.site, adminId: new mongoose_2.Types.ObjectId(adminId),
                title: dto.title, message: dto.message, link, type: dto.type ?? notification_schema_1.NotificationType.SYSTEM, metadata: dto.metadata,
                target: dto.target, role: dto.role, userIds, channel,
                stage: usesPhone ? 'list' : 'email', lockedUntil: new Date(0),
                people: reach.people, phones: usesPhone ? reach.phones : 0, emails: usesEmail ? reach.emails : 0,
            });
        }
        catch (e) {
            const same = e?.code === 11000 && dto.requestId ? await this.broadcasts.findOne({ requestId: dto.requestId }).lean() : null;
            if (same)
                return this.view(same, true);
            throw e;
        }
        this.logger.log(`Broadcast ${made._id}: ${reach.people} people, ${made.phones} phones, ${made.emails} emails`);
        setImmediate(() => void this.work());
        return this.view(made.toObject(), false);
    }
    async recent() {
        const rows = await this.broadcasts.find({}).sort({ createdAt: -1 }).limit(10).lean();
        return rows.map((r) => this.view(r));
    }
    async one(id) {
        const b = mongoose_2.Types.ObjectId.isValid(id) ? await this.broadcasts.findById(id).lean() : null;
        if (!b)
            throw new common_1.NotFoundException('Message not found');
        return this.view(b);
    }
    async stop(id) {
        if (mongoose_2.Types.ObjectId.isValid(id))
            await this.broadcasts.updateOne({ _id: id, status: { $in: ['sending', 'waiting'] } }, { $set: { status: 'stopped', endedAt: new Date(), owner: null, tickets: [] } });
        return this.one(id);
    }
    view(b, already) {
        const { _id, title, message, link, target, role, channel, status, stage, why, resumeAt, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt } = b;
        return {
            id: String(_id), title, message, link, target, role, channel, status, stage, why: why ?? undefined, resumeAt: resumeAt ?? undefined, people, phones, phonesSent, phonesFailed, phonesGone, phoneWhy, emails, emailsSent, emailsFailed, createdAt, endedAt,
            sent: people, ...(already !== undefined && { already }),
        };
    }
    async work() {
        if (this.running)
            return;
        this.running = true;
        try {
            for (;;) {
                const now = new Date();
                const owner = (0, crypto_1.randomUUID)();
                const b = await this.broadcasts.findOneAndUpdate({ site: this.site, $or: [{ status: 'sending', lockedUntil: { $lt: now } }, { status: 'waiting', resumeAt: { $lte: now } }] }, { $set: { status: 'sending', owner, lockedUntil: new Date(Date.now() + LOCK_MS), why: null, resumeAt: null } }, { sort: { createdAt: 1 }, new: true }).lean();
                if (!b)
                    return;
                await this.run(b, owner);
            }
        }
        catch (e) {
            this.logger.error(`Broadcasts: ${e?.message}`);
        }
        finally {
            this.running = false;
        }
    }
    async note(id, owner, set = {}, more = {}) {
        const b = await this.broadcasts.findOneAndUpdate({ _id: id, owner, status: 'sending' }, { $set: { ...set, lockedUntil: new Date(Date.now() + LOCK_MS) }, ...more }, { new: true }).lean();
        if (!b)
            throw new Stopped();
        return b;
    }
    async run(start, owner) {
        const id = start._id;
        let b = start;
        try {
            if (Date.now() - new Date(b.createdAt).getTime() > (b.stage === 'email' ? GIVE_UP_EMAIL_MS : GIVE_UP_MS)) {
                await this.note(id, owner, { status: 'failed', why: 'too_late', endedAt: new Date(), tickets: [] });
                return;
            }
            const usesEmail = b.channel !== admin_send_notification_dto_1.AdminNotifChannel.PUSH;
            if (b.stage === 'list') {
                await this.fillLists(b, owner);
                b = await this.note(id, owner, { stage: 'push', after: null });
            }
            if (b.stage === 'push') {
                await this.sendPushes(b, owner);
                b = await this.note(id, owner, { stage: usesEmail ? 'email' : 'check', after: null });
            }
            if (b.stage === 'email') {
                await this.sendEmails(b, owner);
                b = await this.note(id, owner, { stage: 'check', after: null });
            }
            if (b.stage === 'check')
                await this.checkPhones(b, owner);
            await this.note(id, owner, { status: 'done', stage: 'end', endedAt: new Date(), tickets: [] });
            this.logger.log(`Broadcast ${id} finished`);
        }
        catch (e) {
            if (e instanceof Stopped)
                return;
            const tries = (b.tries ?? 0) + 1;
            const known = e instanceof Later;
            this.logger.warn(`Broadcast ${id} pauses: ${e?.message}`);
            const limit = known && /_limit$/.test(e.why);
            const over = !limit && tries >= MAX_TRIES;
            await this.broadcasts.updateOne({ _id: id, owner, status: 'sending' }, {
                $set: over
                    ? { status: 'failed', why: known ? e.why : 'provider', endedAt: new Date(), tickets: [] }
                    : { status: 'waiting', why: known ? e.why : 'provider', resumeAt: new Date(Date.now() + (known ? e.ms : 2 * MIN)), ...(!limit && { tries }) },
            });
        }
    }
    async *groups(filter, after, size, fields) {
        let last = after ?? null;
        for (;;) {
            const rows = await this.users.find(last ? { $and: [filter, { _id: { $gt: last } }] } : filter).sort({ _id: 1 }).limit(size).select(fields).lean().exec();
            if (!rows.length)
                return;
            yield rows;
            last = rows[rows.length - 1]._id;
        }
    }
    async fillLists(b, owner) {
        const broadcastId = String(b._id);
        for await (const rows of this.groups(this.who(b), b.after, 500, '_id')) {
            const ids = rows.map((u) => u._id);
            const had = new Set((await this.notifications.find({ userId: { $in: ids }, 'metadata.broadcastId': broadcastId }).select('userId').lean().exec()).map((n) => String(n.userId)));
            const fresh = ids.filter((i) => !had.has(String(i)));
            if (fresh.length) {
                const saved = await this.notifications.insertMany(fresh.map((userId) => ({
                    userId, type: b.type, title: b.title, message: b.message, link: b.link, metadata: { ...(b.metadata ?? {}), sentByAdmin: String(b.adminId), broadcastId },
                })));
                saved.forEach((n) => { try {
                    this.gateway.sendNotificationToUser(String(n.userId), n.toObject());
                }
                catch { } });
            }
            await this.note(b._id, owner, { after: ids[ids.length - 1] });
        }
    }
    async sendPushes(b, owner) {
        const seen = new Set();
        for await (const rows of this.groups(this.withPhone(this.who(b)), b.after, 100, '_id pushTokens')) {
            const phones = [];
            rows.forEach((u) => (u.pushTokens ?? []).forEach((t) => { if (!seen.has(t.token)) {
                seen.add(t.token);
                phones.push({ userId: String(u._id), token: t.token });
            } }));
            const r = await this.push.sendMany(phones, { title: b.title, body: b.message, data: { route: b.link, type: b.type } });
            if (r.unreachable)
                throw new Later('provider', 2 * MIN);
            await this.note(b._id, owner, { after: rows[rows.length - 1]._id, ...(r.why && { phoneWhy: r.why }) }, {
                $inc: { phonesSent: r.tickets.length, phonesFailed: r.failed, phonesGone: r.gone }, $push: { tickets: { $each: r.tickets } },
            });
        }
    }
    async sendEmails(b, owner) {
        const filter = this.withEmail(this.who(b));
        let after = b.after;
        let size = 100;
        for (;;) {
            const { value: rows } = await this.groups(filter, after, size, '_id email name appLanguage').next();
            if (!rows)
                return;
            const r = await this.email.sendAdminNotificationBatch(rows, { title: b.title, message: b.message, link: b.link }, String(b._id));
            if ((r.wait === 'daily' || r.wait === 'monthly') && size > 10) {
                size = 10;
                continue;
            }
            if (r.wait === 'daily')
                throw new Later('daily_limit', 60 * MIN);
            if (r.wait === 'monthly')
                throw new Later('monthly_limit', 6 * 60 * MIN);
            if (r.wait)
                throw new Later(r.why ?? 'provider', 3 * MIN);
            after = rows[rows.length - 1]._id;
            await this.note(b._id, owner, { after }, { $inc: { emailsSent: r.sent, emailsFailed: r.failed } });
            await this.pause(700);
        }
    }
    async checkPhones(b, owner) {
        let left = (await this.broadcasts.findById(b._id).select('+tickets').lean())?.tickets ?? [];
        for (let i = 0; left.length && i < 5; i++) {
            await this.pause(i === 0 ? 15_000 : 30_000);
            const r = await this.push.receipts(left);
            const lost = r.failed + r.gone;
            left = r.unknown;
            await this.note(b._id, owner, { tickets: left, ...(r.why && { phoneWhy: r.why }) }, { $inc: { phonesSent: -lost, phonesFailed: r.failed, phonesGone: r.gone } });
        }
    }
};
exports.BroadcastService = BroadcastService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], BroadcastService.prototype, "work", null);
exports.BroadcastService = BroadcastService = BroadcastService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(broadcast_schema_1.Broadcast.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(2, (0, mongoose_1.InjectModel)(notification_schema_1.Notification.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, notifications_gateway_1.NotificationsGateway,
        push_notifications_service_1.PushNotificationsService,
        email_service_1.EmailService,
        config_1.ConfigService])
], BroadcastService);
//# sourceMappingURL=broadcast.service.js.map