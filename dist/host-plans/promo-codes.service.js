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
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PromoCodesService = exports.PromoCodeSchema = exports.PromoCode = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const property_schema_1 = require("../properties/schemas/property.schema");
const host_plans_service_1 = require("./host-plans.service");
let PromoCode = class PromoCode {
    hostId;
    code;
    percentOff;
    propertyIds;
    minNights;
    startsAt;
    endsAt;
    maxUses;
    uses;
    isActive;
};
exports.PromoCode = PromoCode;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], PromoCode.prototype, "hostId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true, unique: true }),
    __metadata("design:type", String)
], PromoCode.prototype, "code", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 5, max: 50 }),
    __metadata("design:type", Number)
], PromoCode.prototype, "percentOff", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [mongoose_2.Types.ObjectId], default: [] }),
    __metadata("design:type", Array)
], PromoCode.prototype, "propertyIds", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 1 }),
    __metadata("design:type", Number)
], PromoCode.prototype, "minNights", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], PromoCode.prototype, "startsAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], PromoCode.prototype, "endsAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Number)
], PromoCode.prototype, "maxUses", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], PromoCode.prototype, "uses", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], PromoCode.prototype, "isActive", void 0);
exports.PromoCode = PromoCode = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true, collection: 'promo_codes' })
], PromoCode);
exports.PromoCodeSchema = mongoose_1.SchemaFactory.createForClass(PromoCode);
const CODE_RE = /^[A-Z0-9]{4,16}$/;
const norm = (c) => String(c ?? '').trim().toUpperCase().replace(/\s+/g, '');
let PromoCodesService = class PromoCodesService {
    codes;
    properties;
    plans;
    constructor(codes, properties, plans) {
        this.codes = codes;
        this.properties = properties;
        this.plans = plans;
    }
    view(c) {
        return {
            id: String(c._id),
            code: c.code,
            percentOff: c.percentOff,
            propertyIds: (c.propertyIds ?? []).map(String),
            minNights: c.minNights ?? 1,
            startsAt: c.startsAt ?? null,
            endsAt: c.endsAt ?? null,
            maxUses: c.maxUses ?? null,
            uses: c.uses ?? 0,
            isActive: c.isActive !== false,
            createdAt: c.createdAt,
        };
    }
    async mine(hostId) {
        const rows = await this.codes.find({ hostId: new mongoose_2.Types.ObjectId(hostId) }).sort({ createdAt: -1 }).lean();
        return { canCreate: await this.plans.canUsePromoCodes(hostId), codes: rows.map((r) => this.view(r)) };
    }
    async checkInput(hostId, dto, partial) {
        const set = {};
        if (!partial || dto.code !== undefined) {
            const code = norm(dto.code);
            if (!CODE_RE.test(code))
                throw new common_1.BadRequestException({ code: 'BAD_CODE', message: 'Use 4 to 16 letters or numbers.' });
            set.code = code;
        }
        if (!partial || dto.percentOff !== undefined) {
            const pct = Math.round(Number(dto.percentOff));
            if (!(pct >= 5 && pct <= 50))
                throw new common_1.BadRequestException({ code: 'BAD_PERCENT', message: 'The discount must be between 5% and 50%.' });
            set.percentOff = pct;
        }
        if (dto.propertyIds !== undefined) {
            const ids = [...new Set((dto.propertyIds ?? []).filter((x) => mongoose_2.Types.ObjectId.isValid(x)))].map((x) => new mongoose_2.Types.ObjectId(x));
            if (ids.length) {
                const own = await this.properties.countDocuments({ _id: { $in: ids }, ownerId: new mongoose_2.Types.ObjectId(hostId) });
                if (own !== ids.length)
                    throw new common_1.ForbiddenException('You can only add your own listings');
            }
            set.propertyIds = ids;
        }
        if (dto.minNights !== undefined)
            set.minNights = Math.max(1, Math.min(90, Math.round(Number(dto.minNights) || 1)));
        if (dto.startsAt !== undefined)
            set.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
        if (dto.endsAt !== undefined)
            set.endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
        if (set.startsAt && set.endsAt && set.endsAt <= set.startsAt)
            throw new common_1.BadRequestException({ code: 'BAD_DATES', message: 'The end date must be after the start date.' });
        if (dto.maxUses !== undefined)
            set.maxUses = dto.maxUses ? Math.max(1, Math.round(Number(dto.maxUses))) : null;
        if (dto.isActive !== undefined)
            set.isActive = !!dto.isActive;
        return set;
    }
    async create(hostId, dto) {
        await this.plans.assertPromoCodes(hostId);
        const set = await this.checkInput(hostId, dto, false);
        try {
            const row = await this.codes.create({ hostId: new mongoose_2.Types.ObjectId(hostId), ...set });
            return this.view(row.toObject());
        }
        catch (err) {
            if (err?.code === 11000)
                throw new common_1.ConflictException({ code: 'CODE_TAKEN', message: 'This code is already used. Try another.' });
            throw err;
        }
    }
    async update(hostId, id, dto) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Code not found');
        if (Object.keys(dto).some((k) => k !== 'isActive') || dto.isActive)
            await this.plans.assertPromoCodes(hostId);
        const set = await this.checkInput(hostId, dto, true);
        try {
            const row = await this.codes.findOneAndUpdate({ _id: id, hostId: new mongoose_2.Types.ObjectId(hostId) }, { $set: set }, { new: true }).lean();
            if (!row)
                throw new common_1.NotFoundException('Code not found');
            return this.view(row);
        }
        catch (err) {
            if (err?.code === 11000)
                throw new common_1.ConflictException({ code: 'CODE_TAKEN', message: 'This code is already used. Try another.' });
            throw err;
        }
    }
    async remove(hostId, id) {
        if (!mongoose_2.Types.ObjectId.isValid(id))
            throw new common_1.NotFoundException('Code not found');
        const res = await this.codes.deleteOne({ _id: id, hostId: new mongoose_2.Types.ObjectId(hostId) });
        if (!res.deletedCount)
            throw new common_1.NotFoundException('Code not found');
    }
    async check(rawCode, propertyId, nights, at = new Date()) {
        const code = norm(rawCode);
        const fail = (reason, message) => new common_1.BadRequestException({ code: 'PROMO_INVALID', reason, message });
        if (!CODE_RE.test(code) || !mongoose_2.Types.ObjectId.isValid(propertyId))
            throw fail('not_found', 'This code doesn’t exist.');
        const promo = await this.codes.findOne({ code }).lean();
        const property = await this.properties.findById(propertyId).select('ownerId').lean();
        if (!promo || !property || String(promo.hostId) !== String(property.ownerId))
            throw fail('not_found', 'This code doesn’t exist for this place.');
        if (!promo.isActive)
            throw fail('inactive', 'This code is no longer active.');
        if (promo.propertyIds?.length && !promo.propertyIds.some((p) => String(p) === String(propertyId)))
            throw fail('not_for_listing', 'This code is not for this place.');
        if (promo.startsAt && at < new Date(promo.startsAt))
            throw fail('not_started', 'This code isn’t active yet.');
        if (promo.endsAt && at > new Date(promo.endsAt))
            throw fail('expired', 'This code has expired.');
        if (promo.maxUses && (promo.uses ?? 0) >= promo.maxUses)
            throw fail('used_up', 'This code has been used up.');
        if (nights > 0 && nights < (promo.minNights ?? 1))
            throw fail('min_nights', `This code is for stays of ${promo.minNights} nights or more.`);
        if (!(await this.plans.canUsePromoCodes(String(promo.hostId))))
            throw fail('inactive', 'This code is no longer active.');
        return { code: promo.code, percentOff: promo.percentOff, id: String(promo._id), minNights: promo.minNights ?? 1 };
    }
    async use(rawCode, propertyId, nights) {
        const ok = await this.check(rawCode, propertyId, nights);
        const filter = { _id: ok.id };
        const promo = await this.codes.findById(ok.id).select('maxUses').lean();
        if (promo?.maxUses)
            filter.uses = { $lt: promo.maxUses };
        const res = await this.codes.updateOne(filter, { $inc: { uses: 1 } });
        if (res.modifiedCount !== 1)
            throw new common_1.BadRequestException({ code: 'PROMO_INVALID', reason: 'used_up', message: 'This code has been used up.' });
        return ok;
    }
    async giveBack(code) {
        if (!code)
            return;
        await this.codes.updateOne({ code: norm(code), uses: { $gt: 0 } }, { $inc: { uses: -1 } });
    }
};
exports.PromoCodesService = PromoCodesService;
exports.PromoCodesService = PromoCodesService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(PromoCode.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, host_plans_service_1.HostPlansService])
], PromoCodesService);
//# sourceMappingURL=promo-codes.service.js.map