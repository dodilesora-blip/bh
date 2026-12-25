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
var _a, _b, _c, _d, _e;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingIssueSchema = exports.BookingIssue = exports.IssueOutcome = exports.IssueStatus = exports.ISSUE_CATEGORIES = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
exports.ISSUE_CATEGORIES = [
    'could_not_check_in',
    'not_as_described',
    'cleanliness',
    'safety',
    'missing_amenities',
    'host_unresponsive',
    'other',
];
var IssueStatus;
(function (IssueStatus) {
    IssueStatus["OPEN"] = "open";
    IssueStatus["RESOLVING"] = "resolving";
    IssueStatus["RESOLVED"] = "resolved";
})(IssueStatus || (exports.IssueStatus = IssueStatus = {}));
var IssueOutcome;
(function (IssueOutcome) {
    IssueOutcome["REFUND"] = "refund";
    IssueOutcome["NO_REFUND"] = "no_refund";
})(IssueOutcome || (exports.IssueOutcome = IssueOutcome = {}));
let BookingIssue = class BookingIssue {
    bookingId;
    guestId;
    hostId;
    propertyId;
    category;
    description;
    photos;
    hostResponse;
    hostRespondedAt;
    payoutFrozen;
    status;
    active;
    outcome;
    refundAmount;
    resolutionNote;
    resolvedBy;
    resolvedAt;
    createdAt;
    updatedAt;
};
exports.BookingIssue = BookingIssue;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Booking', required: true, index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], BookingIssue.prototype, "bookingId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], BookingIssue.prototype, "guestId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], BookingIssue.prototype, "hostId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Property', required: true }),
    __metadata("design:type", typeof (_d = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _d : Object)
], BookingIssue.prototype, "propertyId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: exports.ISSUE_CATEGORIES, required: true }),
    __metadata("design:type", String)
], BookingIssue.prototype, "category", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true, maxlength: 2000 }),
    __metadata("design:type", String)
], BookingIssue.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], BookingIssue.prototype, "photos", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 2000 }),
    __metadata("design:type", String)
], BookingIssue.prototype, "hostResponse", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], BookingIssue.prototype, "hostRespondedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], BookingIssue.prototype, "payoutFrozen", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(IssueStatus), default: IssueStatus.OPEN }),
    __metadata("design:type", String)
], BookingIssue.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], BookingIssue.prototype, "active", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(IssueOutcome) }),
    __metadata("design:type", String)
], BookingIssue.prototype, "outcome", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Number)
], BookingIssue.prototype, "refundAmount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true, maxlength: 500 }),
    __metadata("design:type", String)
], BookingIssue.prototype, "resolutionNote", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User' }),
    __metadata("design:type", typeof (_e = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _e : Object)
], BookingIssue.prototype, "resolvedBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], BookingIssue.prototype, "resolvedAt", void 0);
exports.BookingIssue = BookingIssue = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], BookingIssue);
exports.BookingIssueSchema = mongoose_1.SchemaFactory.createForClass(BookingIssue);
exports.BookingIssueSchema.index({ bookingId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: 'one_active_issue_per_booking' });
exports.BookingIssueSchema.index({ status: 1, createdAt: 1 });
//# sourceMappingURL=booking-issue.schema.js.map