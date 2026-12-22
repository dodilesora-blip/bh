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
exports.BookingChangesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const booking_changes_service_1 = require("./booking-changes.service");
class PreviewChangeDto {
    bookingId;
    checkIn;
    checkOut;
}
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], PreviewChangeDto.prototype, "bookingId", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], PreviewChangeDto.prototype, "checkIn", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], PreviewChangeDto.prototype, "checkOut", void 0);
class RequestChangeDto extends PreviewChangeDto {
    note;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], RequestChangeDto.prototype, "note", void 0);
class DeclineChangeDto {
    reason;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], DeclineChangeDto.prototype, "reason", void 0);
let BookingChangesController = class BookingChangesController {
    changes;
    constructor(changes) {
        this.changes = changes;
    }
    preview(dto, req) {
        return this.changes.preview(req.user, dto);
    }
    request(dto, req) {
        return this.changes.request(req.user, dto);
    }
    forBooking(bookingId, req) {
        return this.changes.forBooking(req.user, bookingId);
    }
    accept(id, req) {
        return this.changes.accept(req.user, id);
    }
    decline(id, dto, req) {
        return this.changes.decline(req.user, id, dto.reason);
    }
    cancel(id, req) {
        return this.changes.cancel(req.user, id);
    }
};
exports.BookingChangesController = BookingChangesController;
__decorate([
    (0, common_1.Post)('preview'),
    (0, swagger_1.ApiOperation)({ summary: 'What new dates would cost (guest). Saves nothing.' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [PreviewChangeDto, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "preview", null);
__decorate([
    (0, common_1.Post)(),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Guest asks to move a paid, confirmed stay' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RequestChangeDto, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "request", null);
__decorate([
    (0, common_1.Get)('booking/:bookingId'),
    (0, swagger_1.ApiOperation)({ summary: 'The latest date change on a booking, and whether one can be requested' }),
    __param(0, (0, common_1.Param)('bookingId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "forBooking", null);
__decorate([
    (0, common_1.Post)(':id/accept'),
    (0, swagger_1.ApiOperation)({ summary: 'Host accepts. Applies now, or waits for the guest to pay the difference.' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':id/decline'),
    (0, swagger_1.ApiOperation)({ summary: 'Host declines' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, DeclineChangeDto, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "decline", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, swagger_1.ApiOperation)({ summary: 'Guest withdraws the request' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], BookingChangesController.prototype, "cancel", null);
exports.BookingChangesController = BookingChangesController = __decorate([
    (0, swagger_1.ApiTags)('Booking date changes'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('booking-changes'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [booking_changes_service_1.BookingChangesService])
], BookingChangesController);
//# sourceMappingURL=booking-changes.controller.js.map