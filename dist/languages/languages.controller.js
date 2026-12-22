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
exports.LanguagesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const user_schema_1 = require("../users/schemas/user.schema");
const languages_service_1 = require("./languages.service");
const languages_dto_1 = require("./dto/languages.dto");
const team_areas_1 = require("../auth/team-areas");
class MoveDto {
    dir;
}
__decorate([
    (0, class_validator_1.IsIn)(['up', 'down']),
    __metadata("design:type", String)
], MoveDto.prototype, "dir", void 0);
const uid = (req) => String(req.user?._id ?? req.user?.id ?? req.user?.userId ?? req.user?.sub);
const uiLang = (h) => (String(h ?? '').toLowerCase().startsWith('fr') ? 'fr' : 'en');
let LanguagesController = class LanguagesController {
    service;
    constructor(service) {
        this.service = service;
    }
    adminCourses() { return this.service.adminCourses(); }
    createCourse(dto) { return this.service.createCourse(dto); }
    updateCourse(id, dto) { return this.service.updateCourse(id, dto); }
    deleteCourse(id) { return this.service.deleteCourse(id); }
    addUnit(id, dto) { return this.service.addUnit(id, dto); }
    updateUnit(id, unitId, dto) { return this.service.updateUnit(id, unitId, dto); }
    moveUnit(id, unitId, dto) { return this.service.moveUnit(id, unitId, dto.dir); }
    deleteUnit(id, unitId) { return this.service.deleteUnit(id, unitId); }
    addLesson(id, unitId, dto) { return this.service.addLesson(id, unitId, dto); }
    updateLesson(id, unitId, lessonId, dto) {
        return this.service.updateLesson(id, unitId, lessonId, dto);
    }
    deleteLesson(id, unitId, lessonId) {
        return this.service.deleteLesson(id, unitId, lessonId);
    }
    draft(dto) { return this.service.draft(dto); }
    me(req) { return this.service.me(uid(req)); }
    updateMe(req, dto) { return this.service.updateMe(uid(req), dto); }
    shop(req) { return this.service.shop(uid(req)); }
    buy(req, dto) { return this.service.buy(uid(req), dto.item); }
    spendLives(req, dto) { return this.service.spendLives(uid(req), dto.count); }
    badges(req) { return this.service.badges(uid(req)); }
    friends(req) { return this.service.friends(uid(req)); }
    follow(req, followId) { return this.service.follow(uid(req), followId); }
    unfollow(req, followId) { return this.service.unfollow(uid(req), followId); }
    explain(dto) { return this.service.explain(dto); }
    league(req) { return this.service.league(uid(req)); }
    courses(req, lang) { return this.service.courses(uid(req), uiLang(lang)); }
    path(req, courseId, lang) {
        return this.service.path(uid(req), courseId, uiLang(lang));
    }
    practice(req, courseId, kind) {
        return this.service.practice(uid(req), courseId, kind === 'mistakes' ? 'mistakes' : 'review');
    }
    completePractice(req, courseId, dto) {
        return this.service.completePractice(uid(req), courseId, dto);
    }
    placement(req, courseId) { return this.service.placement(uid(req), courseId); }
    submitPlacement(req, courseId, dto) {
        return this.service.submitPlacement(uid(req), courseId, dto);
    }
    checkpoint(req, courseId, unitId) {
        return this.service.checkpoint(uid(req), courseId, unitId);
    }
    completeCheckpoint(req, courseId, unitId, dto) {
        return this.service.completeCheckpoint(uid(req), courseId, unitId, dto);
    }
    mock(req, courseId) { return this.service.mock(uid(req), courseId); }
    completeMock(req, courseId, dto) {
        return this.service.completeMock(uid(req), courseId, dto);
    }
    words(req, courseId) { return this.service.words(uid(req), courseId); }
    story(req, courseId, storyId) {
        return this.service.story(uid(req), courseId, storyId);
    }
    completeStory(req, courseId, storyId, dto) {
        return this.service.completeStory(uid(req), courseId, storyId, dto);
    }
    lesson(req, courseId, lessonId) {
        return this.service.lesson(uid(req), courseId, lessonId);
    }
    complete(req, courseId, lessonId, dto) {
        return this.service.complete(uid(req), courseId, lessonId, dto);
    }
};
exports.LanguagesController = LanguagesController;
__decorate([
    (0, common_1.Get)('admin/courses'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "adminCourses", null);
__decorate([
    (0, common_1.Post)('admin/courses'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [languages_dto_1.CourseDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "createCourse", null);
__decorate([
    (0, common_1.Patch)('admin/courses/:id'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, languages_dto_1.UpdateCourseDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "updateCourse", null);
__decorate([
    (0, common_1.Delete)('admin/courses/:id'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "deleteCourse", null);
__decorate([
    (0, common_1.Post)('admin/courses/:id/units'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, languages_dto_1.UnitDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "addUnit", null);
__decorate([
    (0, common_1.Patch)('admin/courses/:id/units/:unitId'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, languages_dto_1.UnitDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "updateUnit", null);
__decorate([
    (0, common_1.Post)('admin/courses/:id/units/:unitId/move'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, MoveDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "moveUnit", null);
__decorate([
    (0, common_1.Delete)('admin/courses/:id/units/:unitId'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "deleteUnit", null);
__decorate([
    (0, common_1.Post)('admin/courses/:id/units/:unitId/lessons'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, languages_dto_1.LessonDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "addLesson", null);
__decorate([
    (0, common_1.Patch)('admin/courses/:id/units/:unitId/lessons/:lessonId'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __param(2, (0, common_1.Param)('lessonId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, languages_dto_1.UpdateLessonDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "updateLesson", null);
__decorate([
    (0, common_1.Delete)('admin/courses/:id/units/:unitId/lessons/:lessonId'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('unitId')),
    __param(2, (0, common_1.Param)('lessonId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "deleteLesson", null);
__decorate([
    (0, common_1.Post)('admin/draft'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('content'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'AI first draft of a lesson (admin reviews before saving)' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [languages_dto_1.DraftDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "draft", null);
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "me", null);
__decorate([
    (0, common_1.Patch)('me'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, languages_dto_1.UpdateLanguageProfileDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "updateMe", null);
__decorate([
    (0, common_1.Get)('shop'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "shop", null);
__decorate([
    (0, common_1.Post)('shop/buy'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, languages_dto_1.BuyDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "buy", null);
__decorate([
    (0, common_1.Post)('lives/spend'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, languages_dto_1.SpendLivesDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "spendLives", null);
__decorate([
    (0, common_1.Get)('badges'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "badges", null);
__decorate([
    (0, common_1.Get)('friends'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "friends", null);
__decorate([
    (0, common_1.Post)('follow/:userId'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "follow", null);
__decorate([
    (0, common_1.Delete)('follow/:userId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "unfollow", null);
__decorate([
    (0, common_1.Post)('explain'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 3_600_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'AI: a short explanation of a wrong answer' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [languages_dto_1.ExplainDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "explain", null);
__decorate([
    (0, common_1.Get)('league'),
    (0, swagger_1.ApiOperation)({ summary: "This week's league: my campus, and campus against campus" }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "league", null);
__decorate([
    (0, common_1.Get)('courses'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('accept-language')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "courses", null);
__decorate([
    (0, common_1.Get)('courses/:courseId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Headers)('accept-language')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "path", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/practice'),
    (0, swagger_1.ApiOperation)({ summary: 'Review session: due and weak exercises from finished lessons' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Query)('kind')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "practice", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/practice/complete'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, languages_dto_1.ResultsDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "completePractice", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/placement'),
    (0, swagger_1.ApiOperation)({ summary: 'Placement test: a few questions per unit' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "placement", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/placement'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, languages_dto_1.ResultsDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "submitPlacement", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/units/:unitId/checkpoint'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('unitId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "checkpoint", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/units/:unitId/checkpoint'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('unitId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, languages_dto_1.ResultsDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "completeCheckpoint", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/mock'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "mock", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/mock'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, languages_dto_1.ResultsDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "completeMock", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/words'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "words", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/stories/:storyId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('storyId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "story", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/stories/:storyId/complete'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('storyId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, languages_dto_1.StoryCompleteDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "completeStory", null);
__decorate([
    (0, common_1.Get)('courses/:courseId/lessons/:lessonId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('lessonId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "lesson", null);
__decorate([
    (0, common_1.Post)('courses/:courseId/lessons/:lessonId/complete'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('courseId')),
    __param(2, (0, common_1.Param)('lessonId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, languages_dto_1.CompleteLessonDto]),
    __metadata("design:returntype", void 0)
], LanguagesController.prototype, "complete", null);
exports.LanguagesController = LanguagesController = __decorate([
    (0, swagger_1.ApiTags)('Languages'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('languages'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [languages_service_1.LanguagesService])
], LanguagesController);
//# sourceMappingURL=languages.controller.js.map