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
exports.TranslationsModule = exports.TranslationsController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const message_schema_1 = require("../chat/schemas/message.schema");
const review_schema_1 = require("../reviews/schemas/review.schema");
const translations_service_1 = require("./translations.service");
class TranslateDto {
    target;
}
__decorate([
    (0, class_validator_1.IsIn)(translations_service_1.TRANSLATION_LANGUAGES),
    __metadata("design:type", String)
], TranslateDto.prototype, "target", void 0);
let TranslationsController = class TranslationsController {
    translations;
    constructor(translations) {
        this.translations = translations;
    }
    status() {
        return { enabled: this.translations.enabled };
    }
    message(id, dto, req) {
        return this.translations.translateMessage(String(req.user._id ?? req.user.id), id, dto.target);
    }
    review(id, dto, req) {
        return this.translations.translateReview(String(req.user._id ?? req.user.id), id, dto.target);
    }
};
exports.TranslationsController = TranslationsController;
__decorate([
    (0, common_1.Get)('status'),
    (0, swagger_1.ApiOperation)({ summary: 'Whether translation is switched on' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TranslationsController.prototype, "status", null);
__decorate([
    (0, common_1.Post)('message/:id'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Translate a message from a conversation you are in' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, TranslateDto, Object]),
    __metadata("design:returntype", void 0)
], TranslationsController.prototype, "message", null);
__decorate([
    (0, common_1.Post)('review/:id'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Translate a published review' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, TranslateDto, Object]),
    __metadata("design:returntype", void 0)
], TranslationsController.prototype, "review", null);
exports.TranslationsController = TranslationsController = __decorate([
    (0, swagger_1.ApiTags)('Translations'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('translations'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [translations_service_1.TranslationsService])
], TranslationsController);
let TranslationsModule = class TranslationsModule {
};
exports.TranslationsModule = TranslationsModule;
exports.TranslationsModule = TranslationsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule,
            mongoose_1.MongooseModule.forFeature([
                { name: translations_service_1.Translation.name, schema: translations_service_1.TranslationSchema },
                { name: message_schema_1.Message.name, schema: message_schema_1.MessageSchema },
                { name: review_schema_1.Review.name, schema: review_schema_1.ReviewSchema },
            ]),
        ],
        controllers: [TranslationsController],
        providers: [translations_service_1.TranslationsService],
    })
], TranslationsModule);
//# sourceMappingURL=translations.module.js.map