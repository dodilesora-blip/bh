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
exports.RentRequestController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const split_payment_dto_1 = require("../split-payments/dto/split-payment.dto");
const split_payments_service_1 = require("../split-payments/split-payments.service");
const user_schema_1 = require("../users/schemas/user.schema");
const checkout_service_1 = require("./checkout.service");
let RentRequestController = class RentRequestController {
    checkout;
    rent;
    constructor(checkout, rent) {
        this.checkout = checkout;
        this.rent = rent;
    }
    async request(cycleId, req, dto) {
        await this.rent.assertCanRequest(cycleId, dto.tenantUserId, String(req.user._id), req.user.role === user_schema_1.UserRole.ADMIN);
        const payment = await this.checkout.requestRent(dto.tenantUserId, {
            cycleId,
            phone: dto.momoPhone,
            operator: dto.momoProvider === 'mtn' ? 'mtn_momo' : 'orange_money',
        });
        void this.rent.tellTenantRequested(cycleId, dto.tenantUserId, payment.amount);
        return { message: 'Payment request sent. The tenant approves it on their phone.', reference: payment.id, amount: payment.amount, expiresAt: payment.expiresAt };
    }
};
exports.RentRequestController = RentRequestController;
__decorate([
    (0, common_1.Post)(['cycles/:cycleId/charge', 'cycles/:cycleId/request']),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.LANDLORD, user_schema_1.UserRole.AGENT, user_schema_1.UserRole.ADMIN),
    (0, swagger_1.ApiOperation)({ summary: 'Send a Mobile Money request to a tenant for what is left of their share' }),
    __param(0, (0, common_1.Param)('cycleId')),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, split_payment_dto_1.InitiateTenantChargeDto]),
    __metadata("design:returntype", Promise)
], RentRequestController.prototype, "request", null);
exports.RentRequestController = RentRequestController = __decorate([
    (0, swagger_1.ApiTags)('Split Payments'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('split-payments'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [checkout_service_1.CheckoutService,
        split_payments_service_1.SplitPaymentsService])
], RentRequestController);
//# sourceMappingURL=rent-request.controller.js.map