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
exports.BroadcastSchema = exports.Broadcast = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let Broadcast = class Broadcast {
    requestId;
    site;
    adminId;
    title;
    message;
    link;
    type;
    metadata;
    target;
    role;
    userIds;
    channel;
    status;
    stage;
    after;
    why;
    resumeAt;
    tries;
    owner;
    lockedUntil;
    people;
    phones;
    phonesSent;
    phonesFailed;
    phonesGone;
    phoneWhy;
    emails;
    emailsSent;
    emailsFailed;
    tickets;
    endedAt;
    createdAt;
};
exports.Broadcast = Broadcast;
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", String)
], Broadcast.prototype, "requestId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "site", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User' }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], Broadcast.prototype, "adminId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "message", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", String)
], Broadcast.prototype, "link", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "type", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], Broadcast.prototype, "metadata", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "target", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", String)
], Broadcast.prototype, "role", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [mongoose_2.Types.ObjectId], default: undefined }),
    __metadata("design:type", Array)
], Broadcast.prototype, "userIds", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, required: true }),
    __metadata("design:type", String)
], Broadcast.prototype, "channel", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['sending', 'waiting', 'done', 'stopped', 'failed'], default: 'sending' }),
    __metadata("design:type", String)
], Broadcast.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['list', 'push', 'email', 'check', 'end'], default: 'list' }),
    __metadata("design:type", String)
], Broadcast.prototype, "stage", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId }),
    __metadata("design:type", Object)
], Broadcast.prototype, "after", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", Object)
], Broadcast.prototype, "why", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    __metadata("design:type", Object)
], Broadcast.prototype, "resumeAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "tries", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", Object)
], Broadcast.prototype, "owner", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    __metadata("design:type", Object)
], Broadcast.prototype, "lockedUntil", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "people", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "phones", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "phonesSent", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "phonesFailed", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "phonesGone", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String }),
    __metadata("design:type", String)
], Broadcast.prototype, "phoneWhy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "emails", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "emailsSent", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], Broadcast.prototype, "emailsFailed", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [{ _id: false, id: String, token: String }], default: [], select: false }),
    __metadata("design:type", Array)
], Broadcast.prototype, "tickets", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date }),
    __metadata("design:type", Date)
], Broadcast.prototype, "endedAt", void 0);
exports.Broadcast = Broadcast = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], Broadcast);
exports.BroadcastSchema = mongoose_1.SchemaFactory.createForClass(Broadcast);
exports.BroadcastSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });
exports.BroadcastSchema.index({ status: 1, site: 1 });
exports.BroadcastSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 });
//# sourceMappingURL=broadcast.schema.js.map