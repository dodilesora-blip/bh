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
exports.CoHostSchema = exports.CoHost = exports.CoHostStatus = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
var CoHostStatus;
(function (CoHostStatus) {
    CoHostStatus["PENDING"] = "pending";
    CoHostStatus["ACTIVE"] = "active";
    CoHostStatus["DECLINED"] = "declined";
    CoHostStatus["REMOVED"] = "removed";
})(CoHostStatus || (exports.CoHostStatus = CoHostStatus = {}));
let CoHost = class CoHost {
    propertyId;
    invitedBy;
    userId;
    contact;
    status;
    open;
    respondedAt;
    createdAt;
    updatedAt;
};
exports.CoHost = CoHost;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Property', required: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], CoHost.prototype, "propertyId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], CoHost.prototype, "invitedBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], CoHost.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], CoHost.prototype, "contact", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(CoHostStatus), default: CoHostStatus.PENDING }),
    __metadata("design:type", String)
], CoHost.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], CoHost.prototype, "open", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], CoHost.prototype, "respondedAt", void 0);
exports.CoHost = CoHost = __decorate([
    (0, mongoose_1.Schema)({ collection: 'co_hosts', timestamps: true })
], CoHost);
exports.CoHostSchema = mongoose_1.SchemaFactory.createForClass(CoHost);
exports.CoHostSchema.index({ propertyId: 1, userId: 1 }, { unique: true, partialFilterExpression: { open: true }, name: 'one_open_invite_per_person' });
exports.CoHostSchema.index({ userId: 1, status: 1 });
exports.CoHostSchema.index({ propertyId: 1, status: 1 });
//# sourceMappingURL=co-host.schema.js.map