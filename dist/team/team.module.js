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
var _a, _b, _c, _d;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TeamModule = exports.TeamController = exports.TeamService = exports.AdminActionInterceptor = exports.AdminActionSchema = exports.AdminAction = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const mongoose_1 = require("@nestjs/mongoose");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const mongoose_2 = require("mongoose");
const rxjs_1 = require("rxjs");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const team_areas_1 = require("../auth/team-areas");
const user_schema_1 = require("../users/schemas/user.schema");
const momo_util_1 = require("../checkout/momo.util");
let AdminAction = class AdminAction {
    actorId;
    actorName;
    actorKind;
    method;
    path;
    areas;
    ok;
    status;
    createdAt;
};
exports.AdminAction = AdminAction;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], AdminAction.prototype, "actorId", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], AdminAction.prototype, "actorName", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], AdminAction.prototype, "actorKind", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], AdminAction.prototype, "method", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], AdminAction.prototype, "path", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], AdminAction.prototype, "areas", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Boolean)
], AdminAction.prototype, "ok", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Number)
], AdminAction.prototype, "status", void 0);
exports.AdminAction = AdminAction = __decorate([
    (0, mongoose_1.Schema)({
        timestamps: { createdAt: true, updatedAt: false },
        collection: 'admin_actions',
    })
], AdminAction);
exports.AdminActionSchema = mongoose_1.SchemaFactory.createForClass(AdminAction);
exports.AdminActionSchema.index({ createdAt: -1 });
exports.AdminActionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });
let AdminActionInterceptor = class AdminActionInterceptor {
    reflector;
    actions;
    logger = new common_1.Logger('AdminActions');
    constructor(reflector, actions) {
        this.reflector = reflector;
        this.actions = actions;
    }
    intercept(context, next) {
        if (context.getType() !== 'http')
            return next.handle();
        const roles = this.reflector.getAllAndOverride(roles_guard_1.ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!roles?.includes(user_schema_1.UserRole.ADMIN))
            return next.handle();
        const req = context.switchToHttp().getRequest();
        const user = req?.user;
        const team = Array.isArray(user?.staffPermissions) && user.staffPermissions.length > 0;
        if (!user || (user.role !== user_schema_1.UserRole.ADMIN && !team))
            return next.handle();
        const areas = this.reflector.getAllAndOverride(team_areas_1.AREA_KEY, [
            context.getHandler(),
            context.getClass(),
        ]) ?? [];
        const method = String(req.method ?? '').toUpperCase();
        const path = String(req.url ?? '').split('?')[0];
        const worthIt = method !== 'GET' || /document|government-id/i.test(path);
        if (!worthIt)
            return next.handle();
        const record = (ok, status) => {
            this.actions
                .create({
                actorId: user._id ?? user.userId,
                actorName: user.name,
                actorKind: user.role === user_schema_1.UserRole.ADMIN ? 'owner' : 'team',
                method,
                path,
                areas,
                ok,
                status,
            })
                .catch((e) => this.logger.warn(`Could not record an admin action: ${e?.message}`));
        };
        return next
            .handle()
            .pipe((0, rxjs_1.tap)({
            next: () => record(true, 200),
            error: (e) => record(false, e?.status ?? 500),
        }));
    }
};
exports.AdminActionInterceptor = AdminActionInterceptor;
exports.AdminActionInterceptor = AdminActionInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, mongoose_1.InjectModel)(AdminAction.name)),
    __metadata("design:paramtypes", [core_1.Reflector, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object])
], AdminActionInterceptor);
class AddMemberDto {
    contact;
    areas;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 120),
    __metadata("design:type", String)
], AddMemberDto.prototype, "contact", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(team_areas_1.TEAM_AREAS.length),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], AddMemberDto.prototype, "areas", void 0);
class SetAreasDto {
    areas;
}
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(team_areas_1.TEAM_AREAS.length),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], SetAreasDto.prototype, "areas", void 0);
const MEMBER_FIELDS = 'name email phoneNumber profilePicture role staffPermissions staffAccessMeta';
let TeamService = class TeamService {
    users;
    actions;
    constructor(users, actions) {
        this.users = users;
        this.actions = actions;
    }
    clean(areas) {
        const bad = (areas ?? []).filter((a) => !(0, team_areas_1.isTeamArea)(a));
        if (bad.length)
            throw new common_1.BadRequestException(`Unknown access: ${bad.join(', ')}`);
        return Array.from(new Set(areas));
    }
    async list() {
        const members = await this.users
            .find({ 'staffPermissions.0': { $exists: true } })
            .select(MEMBER_FIELDS)
            .sort({ name: 1 })
            .lean()
            .exec();
        return { areas: team_areas_1.TEAM_AREAS, refundLimit: team_areas_1.TEAM_REFUND_LIMIT_XAF, members };
    }
    async findByContact(contact) {
        const c = contact.trim();
        if (c.includes('@'))
            return this.users.findOne({ email: c.toLowerCase() }).exec();
        const local = (0, momo_util_1.normalizeCmPhone)(c);
        if (!local)
            throw new common_1.BadRequestException('Enter the email or Cameroonian phone number of their HoroHouse account.');
        return this.users.findOne({ phoneNumber: { $regex: `${local}$` } }).exec();
    }
    async save(user, areas, by) {
        if (!user)
            throw new common_1.NotFoundException('No HoroHouse account with that email or phone. Ask them to create one first.');
        if (user.role === user_schema_1.UserRole.ADMIN)
            throw new common_1.BadRequestException('This person is an admin: they already have every access.');
        if (user.deletedAt)
            throw new common_1.BadRequestException('This account was deleted.');
        await this.users
            .updateOne({ _id: user._id }, {
            $set: {
                staffPermissions: this.clean(areas),
                staffAccessMeta: { updatedAt: new Date(), updatedBy: by },
            },
        })
            .exec();
        return this.users.findById(user._id).select(MEMBER_FIELDS).lean().exec();
    }
    async add(by, dto) {
        if (!dto.areas?.length)
            throw new common_1.BadRequestException('Choose at least one area.');
        return this.save(await this.findByContact(dto.contact), dto.areas, by);
    }
    async setAreas(by, userId, areas) {
        if (!mongoose_2.Types.ObjectId.isValid(userId))
            throw new common_1.NotFoundException('Member not found');
        return this.save(await this.users.findById(userId).exec(), areas, by);
    }
    async activity(page = 1, actorId) {
        const limit = 40;
        const q = {};
        if (actorId && mongoose_2.Types.ObjectId.isValid(actorId))
            q.actorId = new mongoose_2.Types.ObjectId(actorId);
        const items = await this.actions
            .find(q)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit + 1)
            .lean()
            .exec();
        return { items: items.slice(0, limit), hasMore: items.length > limit };
    }
};
exports.TeamService = TeamService;
exports.TeamService = TeamService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(AdminAction.name)),
    __metadata("design:paramtypes", [typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object])
], TeamService);
let TeamController = class TeamController {
    team;
    constructor(team) {
        this.team = team;
    }
    list() {
        return this.team.list();
    }
    add(req, dto) {
        return this.team.add(String(req.user.userId), dto);
    }
    set(req, userId, dto) {
        return this.team.setAreas(String(req.user.userId), userId, dto.areas);
    }
    remove(req, userId) {
        return this.team.setAreas(String(req.user.userId), userId, []);
    }
    activity(page, userId) {
        return this.team.activity(Math.max(1, Number(page) || 1), userId);
    }
};
exports.TeamController = TeamController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Team members and what they can use (owner)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TeamController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({
        summary: 'Give someone access to parts of the admin side (owner)',
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, AddMemberDto]),
    __metadata("design:returntype", void 0)
], TeamController.prototype, "add", null);
__decorate([
    (0, common_1.Patch)(':userId'),
    (0, swagger_1.ApiOperation)({
        summary: 'Change what a team member can use; an empty list removes them (owner)',
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('userId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, SetAreasDto]),
    __metadata("design:returntype", void 0)
], TeamController.prototype, "set", null);
__decorate([
    (0, common_1.Delete)(':userId'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a team member (owner)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], TeamController.prototype, "remove", null);
__decorate([
    (0, common_1.Get)('activity'),
    (0, swagger_1.ApiOperation)({ summary: 'What the team did, newest first (owner)' }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], TeamController.prototype, "activity", null);
exports.TeamController = TeamController = __decorate([
    (0, swagger_1.ApiTags)('Team'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('admin/team'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    __metadata("design:paramtypes", [TeamService])
], TeamController);
let TeamModule = class TeamModule {
};
exports.TeamModule = TeamModule;
exports.TeamModule = TeamModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: AdminAction.name, schema: exports.AdminActionSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
            ]),
        ],
        controllers: [TeamController],
        providers: [
            TeamService,
            { provide: core_1.APP_INTERCEPTOR, useClass: AdminActionInterceptor },
        ],
    })
], TeamModule);
//# sourceMappingURL=team.module.js.map