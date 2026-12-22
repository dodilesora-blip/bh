"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EssentialsModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const notifications_module_1 = require("../notifications/notifications.module");
const user_schema_1 = require("../users/schemas/user.schema");
const digital_lease_schema_1 = require("../digital-lease/schemas/digital-lease.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const essentials_admin_service_1 = require("./essentials-admin.service");
const essentials_controller_1 = require("./essentials.controller");
const essentials_jobs_1 = require("./essentials.jobs");
const essentials_service_1 = require("./essentials.service");
const partner_service_1 = require("./partner.service");
const essentials_schema_1 = require("./schemas/essentials.schema");
let EssentialsModule = class EssentialsModule {
};
exports.EssentialsModule = EssentialsModule;
exports.EssentialsModule = EssentialsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: essentials_schema_1.EssMarket.name, schema: essentials_schema_1.EssMarketSchema },
                { name: essentials_schema_1.EssItemType.name, schema: essentials_schema_1.EssItemTypeSchema },
                { name: essentials_schema_1.EssKitTemplate.name, schema: essentials_schema_1.EssKitTemplateSchema },
                { name: essentials_schema_1.EssShop.name, schema: essentials_schema_1.EssShopSchema },
                { name: essentials_schema_1.EssKitOffer.name, schema: essentials_schema_1.EssKitOfferSchema },
                { name: essentials_schema_1.EssItemOffer.name, schema: essentials_schema_1.EssItemOfferSchema },
                { name: essentials_schema_1.EssCart.name, schema: essentials_schema_1.EssCartSchema },
                { name: essentials_schema_1.EssOrder.name, schema: essentials_schema_1.EssOrderSchema },
                { name: essentials_schema_1.EssPayout.name, schema: essentials_schema_1.EssPayoutSchema },
                { name: essentials_schema_1.EssInterest.name, schema: essentials_schema_1.EssInterestSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: digital_lease_schema_1.DigitalLease.name, schema: digital_lease_schema_1.DigitalLeaseSchema },
                { name: property_schema_1.Property.name, schema: property_schema_1.PropertySchema },
            ]),
            notifications_module_1.NotificationsModule,
        ],
        controllers: [essentials_controller_1.EssentialsController],
        providers: [essentials_service_1.EssentialsService, partner_service_1.PartnerService, essentials_admin_service_1.EssentialsAdminService, essentials_jobs_1.EssentialsJobs],
        exports: [essentials_service_1.EssentialsService],
    })
], EssentialsModule);
//# sourceMappingURL=essentials.module.js.map