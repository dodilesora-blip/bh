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
exports.SavedScholarshipSchema = exports.SavedScholarship = exports.ScholarshipSchema = exports.Scholarship = exports.ScholarshipCoverageSchema = exports.ScholarshipCoverage = exports.PROVIDER_TYPES = exports.SCHOLARSHIP_LEVELS = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
exports.SCHOLARSHIP_LEVELS = ['bachelor', 'master', 'phd', 'diploma'];
exports.PROVIDER_TYPES = ['government', 'university', 'foundation', 'company', 'other'];
let ScholarshipCoverage = class ScholarshipCoverage {
    fullyFunded;
    tuition;
    housing;
    allowance;
    flights;
    amountText;
};
exports.ScholarshipCoverage = ScholarshipCoverage;
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], ScholarshipCoverage.prototype, "fullyFunded", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], ScholarshipCoverage.prototype, "tuition", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], ScholarshipCoverage.prototype, "housing", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], ScholarshipCoverage.prototype, "allowance", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], ScholarshipCoverage.prototype, "flights", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], ScholarshipCoverage.prototype, "amountText", void 0);
exports.ScholarshipCoverage = ScholarshipCoverage = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], ScholarshipCoverage);
exports.ScholarshipCoverageSchema = mongoose_1.SchemaFactory.createForClass(ScholarshipCoverage);
let Scholarship = class Scholarship {
    title;
    provider;
    providerType;
    description;
    levels;
    fields;
    destinationCountry;
    destinationCity;
    eligibleNationalities;
    coverage;
    deadline;
    language;
    requirements;
    documents;
    applyUrl;
    sourceUrl;
    lastCheckedAt;
    isPublished;
    createdBy;
};
exports.Scholarship = Scholarship;
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "provider", void 0);
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.PROVIDER_TYPES, default: 'other' }),
    __metadata("design:type", String)
], Scholarship.prototype, "providerType", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], enum: exports.SCHOLARSHIP_LEVELS, default: [], index: true }),
    __metadata("design:type", Array)
], Scholarship.prototype, "levels", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Scholarship.prototype, "fields", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true, index: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "destinationCountry", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "destinationCity", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Scholarship.prototype, "eligibleNationalities", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: exports.ScholarshipCoverageSchema, default: () => ({}) }),
    __metadata("design:type", ScholarshipCoverage)
], Scholarship.prototype, "coverage", void 0);
__decorate([
    (0, mongoose_1.Prop)({ index: true }),
    __metadata("design:type", Date)
], Scholarship.prototype, "deadline", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "language", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Scholarship.prototype, "requirements", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Scholarship.prototype, "documents", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "applyUrl", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], Scholarship.prototype, "sourceUrl", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: () => new Date() }),
    __metadata("design:type", Date)
], Scholarship.prototype, "lastCheckedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false, index: true }),
    __metadata("design:type", Boolean)
], Scholarship.prototype, "isPublished", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User' }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], Scholarship.prototype, "createdBy", void 0);
exports.Scholarship = Scholarship = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], Scholarship);
exports.ScholarshipSchema = mongoose_1.SchemaFactory.createForClass(Scholarship);
exports.ScholarshipSchema.index({ isPublished: 1, deadline: 1 });
let SavedScholarship = class SavedScholarship {
    userId;
    scholarshipId;
    reminded14;
    reminded3;
};
exports.SavedScholarship = SavedScholarship;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], SavedScholarship.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'Scholarship', required: true, index: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], SavedScholarship.prototype, "scholarshipId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], SavedScholarship.prototype, "reminded14", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], SavedScholarship.prototype, "reminded3", void 0);
exports.SavedScholarship = SavedScholarship = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], SavedScholarship);
exports.SavedScholarshipSchema = mongoose_1.SchemaFactory.createForClass(SavedScholarship);
exports.SavedScholarshipSchema.index({ userId: 1, scholarshipId: 1 }, { unique: true });
//# sourceMappingURL=scholarship.schema.js.map