"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LanguagesModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const languages_controller_1 = require("./languages.controller");
const languages_service_1 = require("./languages.service");
const language_schemas_1 = require("./schemas/language.schemas");
const subscription_schema_1 = require("../payments/schemas/subscription.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const notifications_module_1 = require("../notifications/notifications.module");
let LanguagesModule = class LanguagesModule {
};
exports.LanguagesModule = LanguagesModule;
exports.LanguagesModule = LanguagesModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule,
            mongoose_1.MongooseModule.forFeature([
                { name: language_schemas_1.LanguageCourse.name, schema: language_schemas_1.LanguageCourseSchema },
                { name: language_schemas_1.LanguageProfile.name, schema: language_schemas_1.LanguageProfileSchema },
                { name: language_schemas_1.LanguageMemory.name, schema: language_schemas_1.LanguageMemorySchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: language_schemas_1.LanguageFollow.name, schema: language_schemas_1.LanguageFollowSchema },
                { name: subscription_schema_1.Subscription.name, schema: subscription_schema_1.SubscriptionSchema },
            ]),
            notifications_module_1.NotificationsModule,
        ],
        controllers: [languages_controller_1.LanguagesController],
        providers: [languages_service_1.LanguagesService],
    })
], LanguagesModule);
//# sourceMappingURL=languages.module.js.map