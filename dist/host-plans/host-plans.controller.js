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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PromoCodesController = exports.HostPlansController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const host_plans_service_1 = require("./host-plans.service");
const host_insights_service_1 = require("./host-insights.service");
const listing_writer_service_1 = require("./listing-writer.service");
const promo_codes_service_1 = require("./promo-codes.service");
const uid = (req) => String(req.user?._id ?? req.user?.id ?? req.user?.userId);
class TrialDto {
    planName;
}
__decorate([
    (0, class_validator_1.IsIn)(['host_starter', 'host_growth']),
    __metadata("design:type", String)
], TrialDto.prototype, "planName", void 0);
class ReferralDto {
    code;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(4, 20),
    __metadata("design:type", String)
], ReferralDto.prototype, "code", void 0);
class WriterDto {
    lang;
    type;
    listingType;
    city;
    neighborhood;
    bedrooms;
    bathrooms;
    maxGuests;
    area;
    amenities;
    notes;
    currentTitle;
    currentDescription;
    maxChars;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['en', 'fr']),
    __metadata("design:type", String)
], WriterDto.prototype, "lang", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], WriterDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], WriterDto.prototype, "listingType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], WriterDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], WriterDto.prototype, "neighborhood", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], WriterDto.prototype, "bedrooms", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], WriterDto.prototype, "bathrooms", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], WriterDto.prototype, "maxGuests", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], WriterDto.prototype, "area", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(60),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], WriterDto.prototype, "amenities", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(600),
    __metadata("design:type", String)
], WriterDto.prototype, "notes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], WriterDto.prototype, "currentTitle", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(3000),
    __metadata("design:type", String)
], WriterDto.prototype, "currentDescription", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(200),
    (0, class_validator_1.Max)(3000),
    __metadata("design:type", Number)
], WriterDto.prototype, "maxChars", void 0);
class PromoDto {
    code;
    percentOff;
    propertyIds;
    minNights;
    startsAt;
    endsAt;
    maxUses;
    isActive;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(4, 16),
    __metadata("design:type", String)
], PromoDto.prototype, "code", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(5),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], PromoDto.prototype, "percentOff", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(200),
    (0, class_validator_1.IsMongoId)({ each: true }),
    __metadata("design:type", Array)
], PromoDto.prototype, "propertyIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], PromoDto.prototype, "minNights", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], PromoDto.prototype, "startsAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], PromoDto.prototype, "endsAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Object)
], PromoDto.prototype, "maxUses", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PromoDto.prototype, "isActive", void 0);
class PromoCheckDto {
    code;
    propertyId;
    nights;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 20),
    __metadata("design:type", String)
], PromoCheckDto.prototype, "code", void 0);
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], PromoCheckDto.prototype, "propertyId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PromoCheckDto.prototype, "nights", void 0);
let HostPlansController = class HostPlansController {
    plans;
    insights;
    writer;
    constructor(plans, insights, writer) {
        this.plans = plans;
        this.insights = insights;
        this.writer = writer;
    }
    me(req) {
        return this.plans.overview(uid(req)).then((o) => ({ ...o, aiWriterAvailable: this.writer.enabled }));
    }
    trial(req, dto) {
        return this.plans.startTrial(uid(req), dto.planName);
    }
    founding(req) {
        return this.plans.claimFounding(uid(req));
    }
    async referral(req, dto) {
        await this.plans.applyReferral(uid(req), dto.code);
        return { ok: true };
    }
    hostInsights(req) {
        return this.insights.forHost(uid(req));
    }
    write(req, dto) {
        return this.writer.write(uid(req), dto);
    }
};
exports.HostPlansController = HostPlansController;
__decorate([
    (0, common_1.Get)('me'),
    (0, swagger_1.ApiOperation)({ summary: 'My plan, what I use of it, the exact price of each plan, and the offers' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HostPlansController.prototype, "me", null);
__decorate([
    (0, common_1.Post)('trial'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ summary: 'Start the free month of Starter or Growth (once, for hosts who never had a plan)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, TrialDto]),
    __metadata("design:returntype", void 0)
], HostPlansController.prototype, "trial", null);
__decorate([
    (0, common_1.Post)('founding'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ summary: 'Claim a founding host place: Growth free for 6 months' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HostPlansController.prototype, "founding", null);
__decorate([
    (0, common_1.Post)('referral'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 3_600_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Enter the code of the host who invited me' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ReferralDto]),
    __metadata("design:returntype", Promise)
], HostPlansController.prototype, "referral", null);
__decorate([
    (0, common_1.Get)('insights'),
    (0, swagger_1.ApiOperation)({ summary: 'My hosting numbers (30 days; 12 months and per listing from Growth)' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HostPlansController.prototype, "hostInsights", null);
__decorate([
    (0, common_1.Post)('ai-writer'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 3_600_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Write a listing title and description from its details' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, WriterDto]),
    __metadata("design:returntype", void 0)
], HostPlansController.prototype, "write", null);
exports.HostPlansController = HostPlansController = __decorate([
    (0, swagger_1.ApiTags)('Hosting plans'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('host-plans'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [host_plans_service_1.HostPlansService,
        host_insights_service_1.HostInsightsService,
        listing_writer_service_1.ListingWriterService])
], HostPlansController);
let PromoCodesController = class PromoCodesController {
    codes;
    constructor(codes) {
        this.codes = codes;
    }
    mine(req) {
        return this.codes.mine(uid(req));
    }
    create(req, dto) {
        return this.codes.create(uid(req), dto);
    }
    async check(dto) {
        const ok = await this.codes.check(dto.code, dto.propertyId, dto.nights ?? 0);
        return { code: ok.code, percentOff: ok.percentOff, minNights: ok.minNights };
    }
    update(req, id, dto) {
        return this.codes.update(uid(req), id, dto);
    }
    async remove(req, id) {
        await this.codes.remove(uid(req), id);
    }
};
exports.PromoCodesController = PromoCodesController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'My promo codes' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PromoCodesController.prototype, "mine", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Make a promo code for my guests' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, PromoDto]),
    __metadata("design:returntype", void 0)
], PromoCodesController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('check'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 3_600_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Does this code work for this stay? (guests, before booking)' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [PromoCheckDto]),
    __metadata("design:returntype", Promise)
], PromoCodesController.prototype, "check", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Change or switch off a promo code' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, PromoDto]),
    __metadata("design:returntype", void 0)
], PromoCodesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.HttpCode)(204),
    (0, swagger_1.ApiOperation)({ summary: 'Delete a promo code' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PromoCodesController.prototype, "remove", null);
exports.PromoCodesController = PromoCodesController = __decorate([
    (0, swagger_1.ApiTags)('Promo codes'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('promo-codes'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [promo_codes_service_1.PromoCodesService])
], PromoCodesController);
//# sourceMappingURL=host-plans.controller.js.map