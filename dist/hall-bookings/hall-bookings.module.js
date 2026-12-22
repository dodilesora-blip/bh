"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HallBookingsModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const hall_booking_schema_1 = require("./hall-booking.schema");
const hall_bookings_controller_1 = require("./hall-bookings.controller");
const hall_bookings_service_1 = require("./hall-bookings.service");
const property_schema_1 = require("../properties/schemas/property.schema");
const notifications_module_1 = require("../notifications/notifications.module");
const payments_module_1 = require("../payments/payments.module");
let HallBookingsModule = class HallBookingsModule {
};
exports.HallBookingsModule = HallBookingsModule;
exports.HallBookingsModule = HallBookingsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: hall_booking_schema_1.HallBooking.name, schema: hall_booking_schema_1.HallBookingSchema },
                { name: property_schema_1.Property.name, schema: property_schema_1.PropertySchema },
            ]),
            notifications_module_1.NotificationsModule,
            (0, common_1.forwardRef)(() => payments_module_1.PaymentsModule),
        ],
        controllers: [hall_bookings_controller_1.HallBookingsController],
        providers: [hall_bookings_service_1.HallBookingsService],
        exports: [hall_bookings_service_1.HallBookingsService],
    })
], HallBookingsModule);
//# sourceMappingURL=hall-bookings.module.js.map