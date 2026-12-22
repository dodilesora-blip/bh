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
exports.AccountDeletionModule = exports.AccountDeletionController = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const class_validator_1 = require("class-validator");
const auth_module_1 = require("../auth/auth.module");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const onboarding_guard_1 = require("../auth/guards/onboarding.guard");
const email_module_1 = require("../email/email.module");
const user_schema_1 = require("../users/schemas/user.schema");
const account_deletion_service_1 = require("./account-deletion.service");
class DeleteAccountDto {
    password;
    confirm;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 200),
    __metadata("design:type", String)
], DeleteAccountDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], DeleteAccountDto.prototype, "confirm", void 0);
let AccountDeletionController = class AccountDeletionController {
    service;
    constructor(service) {
        this.service = service;
    }
    check(req) {
        return this.service.check(String(req.user.userId));
    }
    remove(dto, req) {
        return this.service.remove(String(req.user.userId), dto);
    }
};
exports.AccountDeletionController = AccountDeletionController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Can my account be deleted now, and what has to be settled first?' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AccountDeletionController.prototype, "check", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Delete my account and personal data for good' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [DeleteAccountDto, Object]),
    __metadata("design:returntype", void 0)
], AccountDeletionController.prototype, "remove", null);
exports.AccountDeletionController = AccountDeletionController = __decorate([
    (0, swagger_1.ApiTags)('Account'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('account/deletion'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, onboarding_guard_1.AllowIncompleteOnboarding)(),
    __metadata("design:paramtypes", [account_deletion_service_1.AccountDeletionService])
], AccountDeletionController);
let AccountDeletionModule = class AccountDeletionModule {
};
exports.AccountDeletionModule = AccountDeletionModule;
exports.AccountDeletionModule = AccountDeletionModule = __decorate([
    (0, common_1.Module)({
        imports: [mongoose_1.MongooseModule.forFeature([{ name: user_schema_1.User.name, schema: user_schema_1.UserSchema }]), auth_module_1.AuthModule, email_module_1.EmailModule],
        controllers: [AccountDeletionController],
        providers: [account_deletion_service_1.AccountDeletionService],
    })
], AccountDeletionModule);
//# sourceMappingURL=account-deletion.module.js.map