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
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.HostPlanCounterSchema = exports.HostPlanCounter = exports.HostPlanStateSchema = exports.HostPlanState = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let HostPlanState = class HostPlanState {
    userId;
    welcomeBoostUsedAt;
    aiWriterLifetime;
    aiWriterMonthUses;
    aiWriterMonth;
    trialUsedAt;
    trialPlan;
    foundingClaimedAt;
    referralCode;
    referredBy;
    referredAt;
    referralRewardedAt;
    referralRewards;
};
exports.HostPlanState = HostPlanState;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], HostPlanState.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HostPlanState.prototype, "welcomeBoostUsedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], HostPlanState.prototype, "aiWriterLifetime", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], HostPlanState.prototype, "aiWriterMonthUses", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], HostPlanState.prototype, "aiWriterMonth", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HostPlanState.prototype, "trialUsedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], HostPlanState.prototype, "trialPlan", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HostPlanState.prototype, "foundingClaimedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, unique: true, sparse: true }),
    __metadata("design:type", String)
], HostPlanState.prototype, "referralCode", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User' }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], HostPlanState.prototype, "referredBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HostPlanState.prototype, "referredAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], HostPlanState.prototype, "referralRewardedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], HostPlanState.prototype, "referralRewards", void 0);
exports.HostPlanState = HostPlanState = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true, collection: 'host_plan_states' })
], HostPlanState);
exports.HostPlanStateSchema = mongoose_1.SchemaFactory.createForClass(HostPlanState);
let HostPlanCounter = class HostPlanCounter {
    _id;
    count;
};
exports.HostPlanCounter = HostPlanCounter;
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], HostPlanCounter.prototype, "_id", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], HostPlanCounter.prototype, "count", void 0);
exports.HostPlanCounter = HostPlanCounter = __decorate([
    (0, mongoose_1.Schema)({ collection: 'host_plan_counters' })
], HostPlanCounter);
exports.HostPlanCounterSchema = mongoose_1.SchemaFactory.createForClass(HostPlanCounter);
//# sourceMappingURL=host-plan-state.schema.js.map