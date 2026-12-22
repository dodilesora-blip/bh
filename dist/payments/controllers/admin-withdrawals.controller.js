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
exports.AdminWithdrawalsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../../auth/guards/roles.guard");
const team_areas_1 = require("../../auth/team-areas");
const user_schema_1 = require("../../users/schemas/user.schema");
const wallet_service_1 = require("../services/wallet.service");
class MarkSentDto {
    providerReference;
    note;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], MarkSentDto.prototype, "providerReference", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], MarkSentDto.prototype, "note", void 0);
class GiveBackDto {
    reason;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], GiveBackDto.prototype, "reason", void 0);
const adminId = (req) => String(req.user?._id ?? req.user?.id ?? req.user?.userId ?? '');
let AdminWithdrawalsController = class AdminWithdrawalsController {
    wallet;
    constructor(wallet) {
        this.wallet = wallet;
    }
    list(status) {
        const s = status === 'success' || status === 'failed' ? status : 'pending';
        return this.wallet.adminListWithdrawals(s);
    }
    markSent(id, dto, req) {
        return this.wallet.adminMarkWithdrawalSent(id, adminId(req), dto.providerReference, dto.note);
    }
    giveBack(id, dto, req) {
        return this.wallet.adminRefundWithdrawal(id, adminId(req), dto.reason);
    }
};
exports.AdminWithdrawalsController = AdminWithdrawalsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({
        summary: 'Withdrawals waiting to be sent (status=pending) or done (success/failed) (Admin)',
    }),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminWithdrawalsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(':id/sent'),
    (0, team_areas_1.Area)('finance_view', 'finance_refunds'),
    (0, swagger_1.ApiOperation)({
        summary: 'The money was sent by hand: mark the withdrawal done (Admin)',
    }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, MarkSentDto, Object]),
    __metadata("design:returntype", void 0)
], AdminWithdrawalsController.prototype, "markSent", null);
__decorate([
    (0, common_1.Post)(':id/give-back'),
    (0, team_areas_1.Area)('finance_view', 'finance_refunds'),
    (0, swagger_1.ApiOperation)({
        summary: "The money couldn't be sent: back to the host's balance (Admin)",
    }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, GiveBackDto, Object]),
    __metadata("design:returntype", void 0)
], AdminWithdrawalsController.prototype, "giveBack", null);
exports.AdminWithdrawalsController = AdminWithdrawalsController = __decorate([
    (0, swagger_1.ApiTags)('Admin withdrawals'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('admin/withdrawals'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('finance_view'),
    __metadata("design:paramtypes", [wallet_service_1.WalletService])
], AdminWithdrawalsController);
//# sourceMappingURL=admin-withdrawals.controller.js.map