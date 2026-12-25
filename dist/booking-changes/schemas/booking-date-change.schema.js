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
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingDateChangeSchema = exports.BookingDateChange = exports.DateChangeStatus = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
var DateChangeStatus;
(function (DateChangeStatus) {
    DateChangeStatus["PENDING"] = "pending";
    DateChangeStatus["AWAITING_PAYMENT"] = "awaiting_payment";
    DateChangeStatus["APPLYING"] = "applying";
    DateChangeStatus["APPLIED"] = "applied";
    DateChangeStatus["DECLINED"] = "declined";
    DateChangeStatus["CANCELLED"] = "cancelled";
    DateChangeStatus["EXPIRED"] = "expired";
})(DateChangeStatus || (exports.DateChangeStatus = DateChangeStatus = {}));
let BookingDateChange = class BookingDateChange {
    bookingId;
    guestId;
    hostId;
    previousCheckIn;
    previousCheckOut;
    previousTotal;
    checkIn;
    checkOut;
    nights;
    priceBreakdown;
    amountDue;
    refundAmount;
    guestNote;
    declineReason;
    status;
    active;
    expiresAt;
    appliedAt;
    holdAdded;
    stuckAlertedAt;
    createdAt;
    updatedAt;
};
exports.BookingDateChange = BookingDateChange;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Booking', required: true, index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], BookingDateChange.prototype, "bookingId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], BookingDateChange.prototype, "guestId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], BookingDateChange.prototype, "hostId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "previousCheckIn", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "previousCheckOut", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], BookingDateChange.prototype, "previousTotal", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "checkIn", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "checkOut", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], BookingDateChange.prototype, "nights", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], BookingDateChange.prototype, "priceBreakdown", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], BookingDateChange.prototype, "amountDue", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], BookingDateChange.prototype, "refundAmount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 500 }),
    __metadata("design:type", String)
], BookingDateChange.prototype, "guestNote", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 500 }),
    __metadata("design:type", String)
], BookingDateChange.prototype, "declineReason", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(DateChangeStatus), default: DateChangeStatus.PENDING }),
    __metadata("design:type", String)
], BookingDateChange.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], BookingDateChange.prototype, "active", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "expiresAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "appliedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], BookingDateChange.prototype, "holdAdded", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], BookingDateChange.prototype, "stuckAlertedAt", void 0);
exports.BookingDateChange = BookingDateChange = __decorate([
    (0, mongoose_1.Schema)({ collection: 'booking_date_changes', timestamps: true })
], BookingDateChange);
exports.BookingDateChangeSchema = mongoose_1.SchemaFactory.createForClass(BookingDateChange);
exports.BookingDateChangeSchema.index({ bookingId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: 'one_open_change_per_booking' });
exports.BookingDateChangeSchema.index({ status: 1, expiresAt: 1 });
//# sourceMappingURL=booking-date-change.schema.js.map