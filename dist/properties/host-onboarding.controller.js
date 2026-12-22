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
exports.HostOnboardingController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const user_schema_1 = require("../users/schemas/user.schema");
const host_onboarding_service_1 = require("./host-onboarding.service");
const team_areas_1 = require("../auth/team-areas");
class FindOrCreateHostDto {
    phoneNumber;
    name;
    email;
    role;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(6, 25),
    __metadata("design:type", String)
], FindOrCreateHostDto.prototype, "phoneNumber", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], FindOrCreateHostDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], FindOrCreateHostDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['host', 'landlord']),
    __metadata("design:type", String)
], FindOrCreateHostDto.prototype, "role", void 0);
let HostOnboardingController = class HostOnboardingController {
    hostOnboarding;
    constructor(hostOnboarding) {
        this.hostOnboarding = hostOnboarding;
    }
    findOrCreate(dto) {
        return this.hostOnboarding.findOrCreateHost(dto);
    }
    send(propertyId, req) {
        return this.hostOnboarding.sendToHost(propertyId, req.user);
    }
    awaiting() {
        return this.hostOnboarding.awaitingConfirmation();
    }
};
exports.HostOnboardingController = HostOnboardingController;
__decorate([
    (0, common_1.Post)('find-or-create'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ summary: 'Find the host by phone or email, or create their account (becomes a host account)' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [FindOrCreateHostDto]),
    __metadata("design:returntype", void 0)
], HostOnboardingController.prototype, "findOrCreate", null);
__decorate([
    (0, common_1.Post)('listings/:propertyId/send'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ summary: 'Tell the host their listing is ready to check and publish (notification + email)' }),
    __param(0, (0, common_1.Param)('propertyId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], HostOnboardingController.prototype, "send", null);
__decorate([
    (0, common_1.Get)('listings/awaiting'),
    (0, swagger_1.ApiOperation)({ summary: 'Listings the team set up that their hosts haven’t published yet' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], HostOnboardingController.prototype, "awaiting", null);
exports.HostOnboardingController = HostOnboardingController = __decorate([
    (0, swagger_1.ApiTags)('Admin · Listings for hosts'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('admin/hosts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('publish_for_host'),
    __metadata("design:paramtypes", [host_onboarding_service_1.HostOnboardingService])
], HostOnboardingController);
//# sourceMappingURL=host-onboarding.controller.js.map