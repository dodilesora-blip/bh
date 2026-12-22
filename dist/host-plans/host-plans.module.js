"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostPlansModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const subscription_schema_1 = require("../payments/schemas/subscription.schema");
const subscription_plan_schema_1 = require("../payments/schemas/subscription-plan.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const co_host_schema_1 = require("../co-hosts/schemas/co-host.schema");
const host_message_schema_1 = require("../host-messages/schemas/host-message.schema");
const user_schema_1 = require("../users/schemas/user.schema");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const notifications_module_1 = require("../notifications/notifications.module");
const host_plan_state_schema_1 = require("./schemas/host-plan-state.schema");
const host_plans_service_1 = require("./host-plans.service");
const host_insights_service_1 = require("./host-insights.service");
const listing_writer_service_1 = require("./listing-writer.service");
const promo_codes_service_1 = require("./promo-codes.service");
const host_plans_controller_1 = require("./host-plans.controller");
let HostPlansModule = class HostPlansModule {
};
exports.HostPlansModule = HostPlansModule;
exports.HostPlansModule = HostPlansModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule,
            mongoose_1.MongooseModule.forFeature([
                { name: subscription_schema_1.Subscription.name, schema: subscription_schema_1.SubscriptionSchema },
                { name: subscription_plan_schema_1.SubscriptionPlanModel.name, schema: subscription_plan_schema_1.SubscriptionPlanSchema },
                { name: host_plan_state_schema_1.HostPlanState.name, schema: host_plan_state_schema_1.HostPlanStateSchema },
                { name: host_plan_state_schema_1.HostPlanCounter.name, schema: host_plan_state_schema_1.HostPlanCounterSchema },
                { name: property_schema_1.Property.name, schema: property_schema_1.PropertySchema },
                { name: co_host_schema_1.CoHost.name, schema: co_host_schema_1.CoHostSchema },
                { name: host_message_schema_1.HostMessageTemplate.name, schema: host_message_schema_1.HostMessageTemplateSchema },
                { name: user_schema_1.User.name, schema: user_schema_1.UserSchema },
                { name: booking_schema_1.Booking.name, schema: booking_schema_1.BookingSchema },
                { name: host_insights_service_1.ListingViewDay.name, schema: host_insights_service_1.ListingViewDaySchema },
                { name: promo_codes_service_1.PromoCode.name, schema: promo_codes_service_1.PromoCodeSchema },
            ]),
            notifications_module_1.NotificationsModule,
        ],
        controllers: [host_plans_controller_1.HostPlansController, host_plans_controller_1.PromoCodesController],
        providers: [host_plans_service_1.HostPlansService, host_insights_service_1.HostInsightsService, listing_writer_service_1.ListingWriterService, promo_codes_service_1.PromoCodesService],
        exports: [host_plans_service_1.HostPlansService, host_insights_service_1.HostInsightsService, promo_codes_service_1.PromoCodesService],
    })
], HostPlansModule);
//# sourceMappingURL=host-plans.module.js.map