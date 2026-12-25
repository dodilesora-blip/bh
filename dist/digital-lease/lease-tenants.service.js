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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var _a, _b, _c;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaseTenantsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const user_schema_1 = require("../users/schemas/user.schema");
const inquiry_schema_1 = require("../properties/schemas/inquiry.schema");
const appointment_schema_1 = require("../appointments/schemas/appointment.schema");
let LeaseTenantsService = class LeaseTenantsService {
    userModel;
    inquiryModel;
    appointmentModel;
    constructor(userModel, inquiryModel, appointmentModel) {
        this.userModel = userModel;
        this.inquiryModel = inquiryModel;
        this.appointmentModel = appointmentModel;
    }
    async candidates(landlordId) {
        const me = new mongoose_2.Types.ObjectId(landlordId);
        const [fromInquiries, fromViewings] = await Promise.all([
            this.inquiryModel.find({ agentId: me }).select('userId').sort({ createdAt: -1 }).limit(200).lean().exec(),
            this.appointmentModel.find({ agentId: me, clientId: { $exists: true, $ne: null } }).select('clientId').sort({ date: -1 }).limit(200).lean().exec(),
        ]);
        const via = new Map();
        for (const v of fromViewings)
            if (v.clientId)
                via.set(String(v.clientId), 'viewing');
        for (const i of fromInquiries)
            if (i.userId && !via.has(String(i.userId)))
                via.set(String(i.userId), 'inquiry');
        via.delete(String(me));
        if (!via.size)
            return [];
        const users = await this.userModel
            .find({ _id: { $in: [...via.keys()].map((id) => new mongoose_2.Types.ObjectId(id)) }, isActive: { $ne: false } })
            .select('name email phoneNumber')
            .lean()
            .exec();
        return users.map((u) => ({
            _id: String(u._id),
            name: u.name,
            ...(u.phoneNumber && !/^(google_|temp_)/.test(u.phoneNumber) ? { phone: u.phoneNumber } : {}),
            ...(u.email ? { email: u.email } : {}),
            via: via.get(String(u._id)),
        }));
    }
    async findByContact(landlordId, contact) {
        const raw = String(contact ?? '').trim();
        if (raw.length < 6)
            throw new common_1.BadRequestException('Enter their full phone number or email.');
        let query;
        if (raw.includes('@')) {
            query = { email: raw.toLowerCase() };
        }
        else {
            const digits = raw.replace(/[^\d]/g, '');
            const local = digits.replace(/^237/, '');
            if (local.length < 8)
                throw new common_1.BadRequestException('Enter their full phone number or email.');
            query = { phoneNumber: { $in: [local, `237${local}`, `+237${local}`, raw] } };
        }
        const user = await this.userModel.findOne({ ...query, isActive: { $ne: false } }).select('name').lean().exec();
        if (!user || String(user._id) === String(landlordId)) {
            throw new common_1.NotFoundException('No HoroHouse account uses that number or email. Ask them to sign up first.');
        }
        return { _id: String(user._id), name: user.name };
    }
};
exports.LeaseTenantsService = LeaseTenantsService;
exports.LeaseTenantsService = LeaseTenantsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectModel)(inquiry_schema_1.Inquiry.name)),
    __param(2, (0, mongoose_1.InjectModel)(appointment_schema_1.Appointment.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object])
], LeaseTenantsService);
//# sourceMappingURL=lease-tenants.service.js.map