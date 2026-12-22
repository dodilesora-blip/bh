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
exports.BookingIssuesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const user_schema_1 = require("../users/schemas/user.schema");
const cloudinary_1 = require("../utils/cloudinary");
const booking_issues_service_1 = require("./booking-issues.service");
const booking_issue_schema_1 = require("./schemas/booking-issue.schema");
const team_areas_1 = require("../auth/team-areas");
const PHOTO_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
class ReportIssueDto {
    bookingId;
    category;
    description;
    photos;
}
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], ReportIssueDto.prototype, "bookingId", void 0);
__decorate([
    (0, class_validator_1.IsIn)(booking_issue_schema_1.ISSUE_CATEGORIES),
    __metadata("design:type", String)
], ReportIssueDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(20, 2000),
    __metadata("design:type", String)
], ReportIssueDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(6),
    (0, class_validator_1.IsUrl)({ protocols: ['https'], require_protocol: true }, { each: true }),
    __metadata("design:type", Array)
], ReportIssueDto.prototype, "photos", void 0);
class RespondDto {
    message;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 2000),
    __metadata("design:type", String)
], RespondDto.prototype, "message", void 0);
class ResolveIssueDto {
    outcome;
    amount;
    note;
}
__decorate([
    (0, class_validator_1.IsIn)(Object.values(booking_issue_schema_1.IssueOutcome)),
    __metadata("design:type", String)
], ResolveIssueDto.prototype, "outcome", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], ResolveIssueDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 500),
    __metadata("design:type", String)
], ResolveIssueDto.prototype, "note", void 0);
let BookingIssuesController = class BookingIssuesController {
    issues;
    constructor(issues) {
        this.issues = issues;
    }
    async uploadPhoto(req) {
        const data = await req.file({ limits: { fileSize: 15 * 1024 * 1024 } });
        if (!data)
            throw new common_1.BadRequestException('No file uploaded');
        if (!PHOTO_MIME_TYPES.includes(String(data.mimetype).toLowerCase())) {
            throw new common_1.BadRequestException('Upload a photo (JPG, PNG, WEBP or HEIC)');
        }
        const buffer = await data.toBuffer();
        if (buffer.length > PHOTO_MAX_BYTES)
            throw new common_1.BadRequestException('The photo is too large (10 MB maximum)');
        const result = await (0, cloudinary_1.uploadBufferToCloudinary)(buffer, { folder: 'horohouse/booking-issues', resourceType: 'image' });
        return { url: result.secure_url };
    }
    report(dto, req) {
        return this.issues.report(req.user, dto);
    }
    forBooking(bookingId, req) {
        return this.issues.forBooking(req.user, bookingId);
    }
    respond(id, dto, req) {
        return this.issues.respond(req.user, id, dto.message);
    }
    adminList(state) {
        return this.issues.adminList(state === 'resolved' ? 'resolved' : 'open');
    }
    resolve(id, dto, req) {
        if (dto.outcome === booking_issue_schema_1.IssueOutcome.REFUND)
            (0, team_areas_1.assertCanRefund)(req.user, dto.amount);
        return this.issues.resolve(req.user, id, dto);
    }
};
exports.BookingIssuesController = BookingIssuesController;
__decorate([
    (0, common_1.Post)('photos'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload one photo for a problem report' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], BookingIssuesController.prototype, "uploadPhoto", null);
__decorate([
    (0, common_1.Post)(),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Guest reports a problem with a stay (pauses the host payout if still held)' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [ReportIssueDto, Object]),
    __metadata("design:returntype", void 0)
], BookingIssuesController.prototype, "report", null);
__decorate([
    (0, common_1.Get)('booking/:bookingId'),
    (0, swagger_1.ApiOperation)({ summary: 'The problem report on a booking, and whether one can be made' }),
    __param(0, (0, common_1.Param)('bookingId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], BookingIssuesController.prototype, "forBooking", null);
__decorate([
    (0, common_1.Post)(':id/respond'),
    (0, swagger_1.ApiOperation)({ summary: 'Host adds their side' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, RespondDto, Object]),
    __metadata("design:returntype", void 0)
], BookingIssuesController.prototype, "respond", null);
__decorate([
    (0, common_1.Get)('admin/list'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('issues'),
    (0, swagger_1.ApiOperation)({ summary: 'Problem reports to decide (Admin)' }),
    __param(0, (0, common_1.Query)('state')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BookingIssuesController.prototype, "adminList", null);
__decorate([
    (0, common_1.Post)('admin/:id/resolve'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('issues'),
    (0, swagger_1.ApiOperation)({ summary: 'Decide a report: refund the guest and/or release the payout (Admin)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ResolveIssueDto, Object]),
    __metadata("design:returntype", void 0)
], BookingIssuesController.prototype, "resolve", null);
exports.BookingIssuesController = BookingIssuesController = __decorate([
    (0, swagger_1.ApiTags)('Booking issues'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('booking-issues'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [booking_issues_service_1.BookingIssuesService])
], BookingIssuesController);
//# sourceMappingURL=booking-issues.controller.js.map