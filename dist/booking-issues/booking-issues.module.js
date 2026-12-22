"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingIssuesModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const booking_schema_1 = require("../bookings/schema/booking.schema");
const notifications_module_1 = require("../notifications/notifications.module");
const payments_module_1 = require("../payments/payments.module");
const co_hosts_module_1 = require("../co-hosts/co-hosts.module");
const booking_issues_controller_1 = require("./booking-issues.controller");
const booking_issues_service_1 = require("./booking-issues.service");
const booking_issue_schema_1 = require("./schemas/booking-issue.schema");
let BookingIssuesModule = class BookingIssuesModule {
};
exports.BookingIssuesModule = BookingIssuesModule;
exports.BookingIssuesModule = BookingIssuesModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: booking_issue_schema_1.BookingIssue.name, schema: booking_issue_schema_1.BookingIssueSchema },
                { name: booking_schema_1.Booking.name, schema: booking_schema_1.BookingSchema },
            ]),
            payments_module_1.PaymentsModule,
            notifications_module_1.NotificationsModule,
            co_hosts_module_1.CoHostsModule,
        ],
        controllers: [booking_issues_controller_1.BookingIssuesController],
        providers: [booking_issues_service_1.BookingIssuesService],
    })
], BookingIssuesModule);
//# sourceMappingURL=booking-issues.module.js.map