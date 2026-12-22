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
exports.HallBookingsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const team_areas_1 = require("../auth/team-areas");
const user_schema_1 = require("../users/schemas/user.schema");
const event_hall_1 = require("../properties/event-hall");
const hall_bookings_service_1 = require("./hall-bookings.service");
class RequestHallDto {
    propertyId;
    date;
    slot;
    guests;
    eventType;
    extras;
    message;
}
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], RequestHallDto.prototype, "propertyId", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], RequestHallDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsIn)(event_hall_1.HALL_SLOTS),
    __metadata("design:type", String)
], RequestHallDto.prototype, "slot", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100_000),
    __metadata("design:type", Number)
], RequestHallDto.prototype, "guests", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 40),
    __metadata("design:type", String)
], RequestHallDto.prototype, "eventType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], RequestHallDto.prototype, "extras", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 1000),
    __metadata("design:type", String)
], RequestHallDto.prototype, "message", void 0);
class ReasonDto {
    reason;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], ReasonDto.prototype, "reason", void 0);
class SettleCautionDto {
    keep;
    reason;
    note;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], SettleCautionDto.prototype, "keep", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], SettleCautionDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], SettleCautionDto.prototype, "note", void 0);
let HallBookingsController = class HallBookingsController {
    halls;
    constructor(halls) {
        this.halls = halls;
    }
    taken(propertyId, from, days) {
        return this.halls.taken(propertyId, from, days ? Number(days) : undefined);
    }
    request(dto, req) {
        return this.halls.request(dto, req.user);
    }
    cautions(state) {
        return this.halls.adminCautions(state === 'done' ? 'done' : 'open');
    }
    settleCaution(id, dto, req) {
        return this.halls.settleCaution(id, req.user, dto);
    }
    mine(req) {
        return this.halls.mine(req.user);
    }
    hosting(req) {
        return this.halls.hosting(req.user);
    }
    findOne(id, req) {
        return this.halls.findOne(id, req.user);
    }
    accept(id, req) {
        return this.halls.accept(id, req.user);
    }
    decline(id, dto, req) {
        return this.halls.decline(id, dto.reason, req.user);
    }
    cancel(id, dto, req) {
        return this.halls.cancel(id, dto.reason, req.user);
    }
};
exports.HallBookingsController = HallBookingsController;
__decorate([
    (0, common_1.Get)('taken/:propertyId'),
    (0, roles_guard_1.Public)(),
    (0, swagger_1.ApiOperation)({ summary: 'Dates and slots already booked for a hall (for its calendar)' }),
    __param(0, (0, common_1.Param)('propertyId')),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('days')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "taken", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Ask to book a hall for a date and slot' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RequestHallDto, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "request", null);
__decorate([
    (0, common_1.Get)('admin/cautions'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('finance_view'),
    (0, swagger_1.ApiOperation)({ summary: 'Hall cautions to settle (state=open) or settled (state=done) (Admin)' }),
    __param(0, (0, common_1.Query)('state')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "cautions", null);
__decorate([
    (0, common_1.Post)('admin/:id/caution'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('finance_view', 'finance_refunds'),
    (0, swagger_1.ApiOperation)({ summary: 'Give the caution back, or keep part of it for damage (Admin)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, SettleCautionDto, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "settleCaution", null);
__decorate([
    (0, common_1.Get)('mine'),
    (0, swagger_1.ApiOperation)({ summary: 'My hall requests and bookings' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "mine", null);
__decorate([
    (0, common_1.Get)('hosting'),
    (0, swagger_1.ApiOperation)({ summary: 'Requests and bookings for the halls I own' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "hosting", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id/accept'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "accept", null);
__decorate([
    (0, common_1.Patch)(':id/decline'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReasonDto, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "decline", null);
__decorate([
    (0, common_1.Patch)(':id/cancel'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ReasonDto, Object]),
    __metadata("design:returntype", void 0)
], HallBookingsController.prototype, "cancel", null);
exports.HallBookingsController = HallBookingsController = __decorate([
    (0, swagger_1.ApiTags)('hall-bookings'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)('hall-bookings'),
    __metadata("design:paramtypes", [hall_bookings_service_1.HallBookingsService])
], HallBookingsController);
//# sourceMappingURL=hall-bookings.controller.js.map