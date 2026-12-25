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
var ScholarshipsService_1;
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScholarshipsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const schedule_1 = require("@nestjs/schedule");
const mongoose_2 = require("mongoose");
const scholarship_schema_1 = require("./schemas/scholarship.schema");
const student_profile_schema_1 = require("../student-profiles/schemas/student-profile.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const regex_util_1 = require("../common/regex.util");
const DAY = 24 * 60 * 60 * 1000;
function levelsFor(studyLevel) {
    const v = String(studyLevel ?? '').toUpperCase();
    if (/^L[1-3]$/.test(v))
        return ['bachelor'];
    if (v === 'BTS')
        return ['diploma', 'bachelor'];
    if (/^M[12]$/.test(v))
        return ['master'];
    if (v === 'PHD')
        return ['phd'];
    return [];
}
const openFilter = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return { $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: today } }] };
};
let ScholarshipsService = ScholarshipsService_1 = class ScholarshipsService {
    scholarshipModel;
    savedModel;
    profileModel;
    notifications;
    logger = new common_1.Logger(ScholarshipsService_1.name);
    constructor(scholarshipModel, savedModel, profileModel, notifications) {
        this.scholarshipModel = scholarshipModel;
        this.savedModel = savedModel;
        this.profileModel = profileModel;
        this.notifications = notifications;
    }
    async list(userId, q) {
        const page = q.page ?? 1;
        const limit = q.limit ?? 20;
        const and = [{ isPublished: true }, openFilter()];
        if (q.level)
            and.push({ levels: q.level });
        if (q.country)
            and.push({ destinationCountry: new RegExp(`^${(0, regex_util_1.escapeRegex)(q.country)}$`, 'i') });
        if (q.field)
            and.push({ $or: [{ fields: { $size: 0 } }, { fields: new RegExp((0, regex_util_1.escapeRegex)(q.field), 'i') }] });
        if (q.fullyFunded)
            and.push({ 'coverage.fullyFunded': true });
        if (q.withinDays)
            and.push({ deadline: { $lte: new Date(Date.now() + q.withinDays * DAY) } });
        if (q.q) {
            const rx = new RegExp((0, regex_util_1.escapeRegex)(q.q), 'i');
            and.push({ $or: [{ title: rx }, { provider: rx }, { destinationCountry: rx }, { destinationCity: rx }, { fields: rx }] });
        }
        const filter = { $and: and };
        const savedIds = new Set((await this.savedModel.find({ userId: new mongoose_2.Types.ObjectId(userId) }).select('scholarshipId').lean())
            .map((s) => String(s.scholarshipId)));
        if (q.matched) {
            const profile = await this.profileModel.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).select('studyLevel faculty').lean();
            const myLevels = levelsFor(profile?.studyLevel);
            const faculty = String(profile?.faculty ?? '').toLowerCase().trim();
            const all = await this.scholarshipModel.find(filter).limit(300).lean();
            const scored = all
                .map((s) => {
                let score = 0;
                if (myLevels.length && s.levels?.some((l) => myLevels.includes(l)))
                    score += 2;
                if (!s.levels?.length)
                    score += 1;
                if (faculty && s.fields?.some((f) => f.toLowerCase().includes(faculty) || faculty.includes(f.toLowerCase())))
                    score += 2;
                if (!s.fields?.length)
                    score += 0.5;
                return { s, score };
            })
                .sort((a, b) => b.score - a.score || this.byDeadline(a.s, b.s));
            const items = scored.slice((page - 1) * limit, page * limit).map(({ s, score }) => ({ ...this.view(s, savedIds), match: score >= 3 }));
            return { items, total: scored.length, page, limit };
        }
        const [docs, total] = await Promise.all([
            this.scholarshipModel.aggregate([
                { $match: filter },
                { $addFields: { _noDeadline: { $cond: [{ $ifNull: ['$deadline', false] }, 0, 1] } } },
                { $sort: { _noDeadline: 1, deadline: 1, createdAt: -1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
            ]),
            this.scholarshipModel.countDocuments(filter),
        ]);
        return { items: docs.map((s) => this.view(s, savedIds)), total, page, limit };
    }
    async summary(userId) {
        const base = { $and: [{ isPublished: true }, openFilter()] };
        const soon = { $and: [...base.$and, { deadline: { $lte: new Date(Date.now() + 30 * DAY) } }] };
        const [open, closingSoon, next, savedRows] = await Promise.all([
            this.scholarshipModel.countDocuments(base),
            this.scholarshipModel.countDocuments(soon),
            this.scholarshipModel.find(soon).sort({ deadline: 1 }).limit(5).lean(),
            this.savedModel.find({ userId: new mongoose_2.Types.ObjectId(userId) }).select('scholarshipId').lean(),
        ]);
        const savedIds = new Set(savedRows.map((r) => String(r.scholarshipId)));
        return { open, closingSoon, next: next.map((s) => this.view(s, savedIds)) };
    }
    async detail(userId, id) {
        const s = await this.findPublished(id);
        const saved = await this.savedModel.exists({ userId: new mongoose_2.Types.ObjectId(userId), scholarshipId: s._id });
        return this.view(s, new Set(saved ? [String(s._id)] : []));
    }
    async save(userId, id) {
        const s = await this.findPublished(id);
        await this.savedModel.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), scholarshipId: s._id }, { $setOnInsert: { userId: new mongoose_2.Types.ObjectId(userId), scholarshipId: s._id } }, { upsert: true });
        return { saved: true };
    }
    async unsave(userId, id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Scholarship not found');
        await this.savedModel.deleteOne({ userId: new mongoose_2.Types.ObjectId(userId), scholarshipId: new mongoose_2.Types.ObjectId(id) });
        return { saved: false };
    }
    async saved(userId) {
        const rows = await this.savedModel.find({ userId: new mongoose_2.Types.ObjectId(userId) }).sort({ createdAt: -1 }).lean();
        const docs = await this.scholarshipModel.find({ _id: { $in: rows.map((r) => r.scholarshipId) }, isPublished: true }).lean();
        const ids = new Set(docs.map((d) => String(d._id)));
        return docs.sort((a, b) => this.byDeadline(a, b)).map((s) => this.view(s, ids));
    }
    async adminList(q) {
        const and = [];
        if (q.status === 'published')
            and.push({ isPublished: true }, openFilter());
        if (q.status === 'draft')
            and.push({ isPublished: false });
        if (q.status === 'expired')
            and.push({ deadline: { $lt: new Date(new Date().setHours(0, 0, 0, 0)) } });
        if (q.q) {
            const rx = new RegExp((0, regex_util_1.escapeRegex)(q.q), 'i');
            and.push({ $or: [{ title: rx }, { provider: rx }, { destinationCountry: rx }] });
        }
        const docs = await this.scholarshipModel.find(and.length ? { $and: and } : {}).sort({ updatedAt: -1 }).limit(200).lean();
        return docs.map((s) => this.view(s, new Set()));
    }
    async create(adminId, dto) {
        const doc = await this.scholarshipModel.create({
            ...this.clean(dto),
            deadline: dto.deadline ? new Date(dto.deadline) : undefined,
            lastCheckedAt: new Date(),
            createdBy: new mongoose_2.Types.ObjectId(adminId),
        });
        return this.view(doc.toObject(), new Set());
    }
    async update(id, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Scholarship not found');
        const { markChecked, deadline, ...rest } = dto;
        const set = this.clean(rest);
        const unset = {};
        if (deadline === null)
            unset.deadline = 1;
        else if (deadline)
            set.deadline = new Date(deadline);
        if (markChecked)
            set.lastCheckedAt = new Date();
        if (rest.coverage) {
            set.coverage = { fullyFunded: false, tuition: false, housing: false, allowance: false, flights: false, ...rest.coverage };
        }
        const doc = await this.scholarshipModel.findByIdAndUpdate(id, { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { new: true, runValidators: true }).lean();
        if (!doc)
            throw new common_1.NotFoundException('Scholarship not found');
        return this.view(doc, new Set());
    }
    async remove(id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Scholarship not found');
        const res = await this.scholarshipModel.deleteOne({ _id: id });
        if (!res.deletedCount)
            throw new common_1.NotFoundException('Scholarship not found');
        await this.savedModel.deleteMany({ scholarshipId: new mongoose_2.Types.ObjectId(id) });
        return { deleted: true };
    }
    async sendDeadlineReminders() {
        for (const days of [14, 3]) {
            try {
                await this.remindAt(days);
            }
            catch (err) {
                this.logger.warn(`Scholarship reminders (${days} days) failed: ${err?.message}`);
            }
        }
    }
    async remindAt(days) {
        const flag = days === 14 ? 'reminded14' : 'reminded3';
        const from = new Date(Date.now() + (days - 1) * DAY);
        const to = new Date(Date.now() + days * DAY);
        const due = await this.scholarshipModel.find({ isPublished: true, deadline: { $gt: from, $lte: to } }).select('_id title').lean();
        if (!due.length)
            return;
        const titles = new Map(due.map((d) => [String(d._id), d.title]));
        const rows = await this.savedModel.find({ scholarshipId: { $in: due.map((d) => d._id) }, [flag]: false }).lean();
        let sent = 0;
        for (const row of rows) {
            const claimed = await this.savedModel.updateOne({ _id: row._id, [flag]: false }, { $set: { [flag]: true } });
            if (!claimed.modifiedCount)
                continue;
            const title = titles.get(String(row.scholarshipId)) ?? '';
            await this.notifications.create({
                userId: String(row.userId),
                type: notification_schema_1.NotificationType.SYSTEM,
                title: days === 14 ? 'Scholarship deadline in 2 weeks' : 'Scholarship deadline in 3 days',
                message: `${title}: applications close ${days === 14 ? 'in 2 weeks' : 'in 3 days'}. Get your documents ready.`,
                link: `/student/scholarships/${row.scholarshipId}`,
            }, {
                title: days === 14 ? 'Date limite de bourse dans 2 semaines' : 'Date limite de bourse dans 3 jours',
                message: `${title} : les candidatures ferment ${days === 14 ? 'dans 2 semaines' : 'dans 3 jours'}. Préparez vos documents.`,
            }).catch(() => undefined);
            sent++;
        }
        if (sent)
            this.logger.log(`Sent ${sent} scholarship reminder(s) (${days} days)`);
    }
    async findPublished(id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Scholarship not found');
        const s = await this.scholarshipModel.findOne({ _id: id, isPublished: true }).lean();
        if (!s)
            throw new common_1.NotFoundException('Scholarship not found');
        return s;
    }
    byDeadline(a, b) {
        const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return da - db;
    }
    clean(dto) {
        const out = { ...dto };
        for (const k of ['fields', 'eligibleNationalities', 'requirements', 'documents', 'levels']) {
            if (Array.isArray(out[k]))
                out[k] = [...new Set(out[k].map((v) => String(v).trim()).filter(Boolean))];
        }
        if (out.applyUrl && !/^https:\/\//i.test(out.applyUrl))
            throw new common_1.BadRequestException('The apply link must start with https://');
        return out;
    }
    view(s, savedIds) {
        const id = String(s._id);
        const deadline = s.deadline ? new Date(s.deadline) : null;
        return {
            _id: id,
            title: s.title,
            provider: s.provider,
            providerType: s.providerType,
            description: s.description,
            levels: s.levels ?? [],
            fields: s.fields ?? [],
            destinationCountry: s.destinationCountry,
            destinationCity: s.destinationCity,
            eligibleNationalities: s.eligibleNationalities ?? [],
            coverage: s.coverage ?? {},
            deadline: deadline ? deadline.toISOString() : null,
            daysLeft: deadline ? Math.ceil((deadline.getTime() - Date.now()) / DAY) : null,
            language: s.language,
            requirements: s.requirements ?? [],
            documents: s.documents ?? [],
            applyUrl: s.applyUrl,
            sourceUrl: s.sourceUrl,
            lastCheckedAt: s.lastCheckedAt,
            createdAt: s.createdAt,
            isPublished: !!s.isPublished,
            saved: savedIds.has(id),
        };
    }
};
exports.ScholarshipsService = ScholarshipsService;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *', { name: 'scholarship-deadline-reminders', timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ScholarshipsService.prototype, "sendDeadlineReminders", null);
exports.ScholarshipsService = ScholarshipsService = ScholarshipsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(scholarship_schema_1.Scholarship.name)),
    __param(1, (0, mongoose_1.InjectModel)(scholarship_schema_1.SavedScholarship.name)),
    __param(2, (0, mongoose_1.InjectModel)(student_profile_schema_1.StudentProfile.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, notifications_service_1.NotificationsService])
], ScholarshipsService);
//# sourceMappingURL=scholarships.service.js.map