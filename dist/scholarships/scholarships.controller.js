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
exports.ScholarshipsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const user_schema_1 = require("../users/schemas/user.schema");
const scholarships_service_1 = require("./scholarships.service");
const scholarship_dto_1 = require("./dto/scholarship.dto");
const team_areas_1 = require("../auth/team-areas");
class AdminScholarshipQueryDto {
    q;
    status;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], AdminScholarshipQueryDto.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['published', 'draft', 'expired']),
    __metadata("design:type", String)
], AdminScholarshipQueryDto.prototype, "status", void 0);
const uid = (req) => String(req.user?._id ?? req.user?.id ?? req.user?.userId ?? req.user?.sub);
let ScholarshipsController = class ScholarshipsController {
    service;
    constructor(service) {
        this.service = service;
    }
    adminList(q) {
        return this.service.adminList(q);
    }
    create(req, dto) {
        return this.service.create(uid(req), dto);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
    list(req, q) {
        return this.service.list(uid(req), q);
    }
    summary(req) {
        return this.service.summary(uid(req));
    }
    saved(req) {
        return this.service.saved(uid(req));
    }
    detail(req, id) {
        return this.service.detail(uid(req), id);
    }
    save(req, id) {
        return this.service.save(uid(req), id);
    }
    unsave(req, id) {
        return this.service.unsave(uid(req), id);
    }
};
exports.ScholarshipsController = ScholarshipsController;
__decorate([
    (0, common_1.Get)('admin/all'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    (0, swagger_1.ApiOperation)({ summary: 'All scholarships, drafts and expired included (admin)' }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AdminScholarshipQueryDto]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "adminList", null);
__decorate([
    (0, common_1.Post)('admin'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    (0, swagger_1.ApiOperation)({ summary: 'Add a scholarship (admin)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, scholarship_dto_1.CreateScholarshipDto]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)('admin/:id'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    (0, swagger_1.ApiOperation)({ summary: 'Edit, publish or unpublish a scholarship (admin)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, scholarship_dto_1.UpdateScholarshipDto]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)('admin/:id'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    (0, swagger_1.ApiOperation)({ summary: 'Delete a scholarship (admin)' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "remove", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Open scholarships, with filters; matched=true sorts by fit with my profile' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, scholarship_dto_1.ScholarshipQueryDto]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('summary'),
    (0, swagger_1.ApiOperation)({ summary: 'Open count, closing within 30 days, and the next five deadlines' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('saved'),
    (0, swagger_1.ApiOperation)({ summary: 'Scholarships I saved' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "saved", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'One scholarship' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "detail", null);
__decorate([
    (0, common_1.Post)(':id/save'),
    (0, swagger_1.ApiOperation)({ summary: 'Save a scholarship (deadline reminders 14 and 3 days before)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "save", null);
__decorate([
    (0, common_1.Delete)(':id/save'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a saved scholarship' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ScholarshipsController.prototype, "unsave", null);
exports.ScholarshipsController = ScholarshipsController = __decorate([
    (0, swagger_1.ApiTags)('Scholarships'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('scholarships'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [scholarships_service_1.ScholarshipsService])
], ScholarshipsController);
//# sourceMappingURL=scholarships.controller.js.map