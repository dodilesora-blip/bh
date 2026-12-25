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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeadsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const lead_schema_1 = require("./schemas/lead.schema");
let LeadsService = class LeadsService {
    leadModel;
    constructor(leadModel) {
        this.leadModel = leadModel;
    }
    scope(actor) {
        if (actor?.role === 'admin')
            return {};
        return { ownerId: new mongoose_2.Types.ObjectId(String(actor._id)) };
    }
    byId(id, actor) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException(`Lead #${id} not found`);
        return { _id: new mongoose_2.Types.ObjectId(id), ...this.scope(actor) };
    }
    async create(createLeadDto, actor) {
        const createdLead = new this.leadModel({ ...createLeadDto, ownerId: new mongoose_2.Types.ObjectId(String(actor._id)) });
        return createdLead.save();
    }
    async findAll(actor) {
        return this.leadModel.find(this.scope(actor)).sort({ createdAt: -1 }).exec();
    }
    async findOne(id, actor) {
        const lead = await this.leadModel.findOne(this.byId(id, actor)).exec();
        if (!lead) {
            throw new common_1.NotFoundException(`Lead #${id} not found`);
        }
        return lead;
    }
    async update(id, updateData, actor) {
        const existingLead = await this.leadModel
            .findOneAndUpdate(this.byId(id, actor), updateData, { new: true })
            .exec();
        if (!existingLead) {
            throw new common_1.NotFoundException(`Lead #${id} not found`);
        }
        return existingLead;
    }
    async remove(id, actor) {
        const deletedLead = await this.leadModel.findOneAndDelete(this.byId(id, actor)).exec();
        if (!deletedLead) {
            throw new common_1.NotFoundException(`Lead #${id} not found`);
        }
        return deletedLead;
    }
    async addNote(id, content, actor) {
        const lead = await this.leadModel.findOneAndUpdate(this.byId(id, actor), { $push: { notes: { content, createdAt: new Date() } } }, { new: true }).exec();
        if (!lead) {
            throw new common_1.NotFoundException(`Lead #${id} not found`);
        }
        return lead;
    }
    async getStats(actor) {
        const now = new Date();
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const mine = this.scope(actor);
        const [total, newCount, contactedCount, qualifiedCount, lostCount, newThisWeek] = await Promise.all([
            this.leadModel.countDocuments(mine).exec(),
            this.leadModel.countDocuments({ ...mine, status: 'new' }).exec(),
            this.leadModel.countDocuments({ ...mine, status: 'contacted' }).exec(),
            this.leadModel.countDocuments({ ...mine, status: 'qualified' }).exec(),
            this.leadModel.countDocuments({ ...mine, status: 'lost' }).exec(),
            this.leadModel.countDocuments({ ...mine, createdAt: { $gte: oneWeekAgo } }).exec(),
        ]);
        return {
            total,
            new: newCount,
            contacted: contactedCount,
            qualified: qualifiedCount,
            lost: lostCount,
            newThisWeek,
            conversionRate: total > 0 ? Math.round((qualifiedCount / total) * 100) : 0,
        };
    }
};
exports.LeadsService = LeadsService;
exports.LeadsService = LeadsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(lead_schema_1.Lead.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object])
], LeadsService);
//# sourceMappingURL=leads.service.js.map