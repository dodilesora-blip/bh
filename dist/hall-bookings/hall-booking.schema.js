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
exports.HallBookingSchema = exports.HallBooking = exports.HOLDING_STATUSES = exports.CAUTION_STATES = exports.HALL_PAY_PARTS = exports.HallBookingStatus = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const event_hall_1 = require("../properties/event-hall");
var HallBookingStatus;
(function (HallBookingStatus) {
    HallBookingStatus["REQUESTED"] = "requested";
    HallBookingStatus["ACCEPTED"] = "accepted";
    HallBookingStatus["DECLINED"] = "declined";
    HallBookingStatus["CANCELLED"] = "cancelled";
    HallBookingStatus["COMPLETED"] = "completed";
})(HallBookingStatus || (exports.HallBookingStatus = HallBookingStatus = {}));
exports.HALL_PAY_PARTS = ['deposit', 'balance', 'caution'];
exports.CAUTION_STATES = ['none', 'held', 'settling', 'refunded', 'kept', 'partly_kept'];
exports.HOLDING_STATUSES = [HallBookingStatus.ACCEPTED, HallBookingStatus.COMPLETED];
let HallBooking = class HallBooking {
    propertyId;
    guestId;
    hostId;
    date;
    slot;
    guests;
    eventType;
    extras;
    message;
    price;
    status;
    declineReason;
    cancelReason;
    cancelledBy;
    answeredAt;
    payments;
    hostHeld;
    payoutReleasedAt;
    cautionState;
    cautionSettlement;
};
exports.HallBooking = HallBooking;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Property', required: true, index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], HallBooking.prototype, "propertyId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], HallBooking.prototype, "guestId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], HallBooking.prototype, "hostId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, match: /^\d{4}-\d{2}-\d{2}$/ }),
    __metadata("design:type", String)
], HallBooking.prototype, "date", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: event_hall_1.HALL_SLOTS, required: true }),
    __metadata("design:type", String)
], HallBooking.prototype, "slot", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, min: 1 }),
    __metadata("design:type", Number)
], HallBooking.prototype, "guests", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'other' }),
    __metadata("design:type", String)
], HallBooking.prototype, "eventType", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [{ name: String, price: Number }], default: [] }),
    __metadata("design:type", Array)
], HallBooking.prototype, "extras", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 1000, default: '' }),
    __metadata("design:type", String)
], HallBooking.prototype, "message", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], HallBooking.prototype, "price", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(HallBookingStatus), default: HallBookingStatus.REQUESTED, index: true }),
    __metadata("design:type", String)
], HallBooking.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 500 }),
    __metadata("design:type", String)
], HallBooking.prototype, "declineReason", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 500 }),
    __metadata("design:type", String)
], HallBooking.prototype, "cancelReason", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['guest', 'host'] }),
    __metadata("design:type", String)
], HallBooking.prototype, "cancelledBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HallBooking.prototype, "answeredAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: {} }),
    __metadata("design:type", Object)
], HallBooking.prototype, "payments", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], HallBooking.prototype, "hostHeld", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HallBooking.prototype, "payoutReleasedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: exports.CAUTION_STATES, default: 'none' }),
    __metadata("design:type", String)
], HallBooking.prototype, "cautionState", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], HallBooking.prototype, "cautionSettlement", void 0);
exports.HallBooking = HallBooking = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], HallBooking);
exports.HallBookingSchema = mongoose_1.SchemaFactory.createForClass(HallBooking);
exports.HallBookingSchema.index({ propertyId: 1, date: 1, status: 1 });
//# sourceMappingURL=hall-booking.schema.js.map