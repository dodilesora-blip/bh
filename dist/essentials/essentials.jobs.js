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
var EssentialsJobs_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EssentialsJobs = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const essentials_service_1 = require("./essentials.service");
let EssentialsJobs = EssentialsJobs_1 = class EssentialsJobs {
    ess;
    logger = new common_1.Logger(EssentialsJobs_1.name);
    running = false;
    constructor(ess) {
        this.ess = ess;
    }
    async run() {
        if (this.running)
            return;
        this.running = true;
        try {
            await this.ess.expireUnpaid();
            await this.ess.chaseShops();
            const released = await this.ess.releaseHeld();
            if (released)
                this.logger.log(`Released ${released} order(s) for payout`);
        }
        catch (err) {
            this.logger.error(`Essentials job failed: ${err?.message ?? err}`);
        }
        finally {
            this.running = false;
        }
    }
};
exports.EssentialsJobs = EssentialsJobs;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE, { name: 'essentials-orders' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EssentialsJobs.prototype, "run", null);
exports.EssentialsJobs = EssentialsJobs = EssentialsJobs_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [essentials_service_1.EssentialsService])
], EssentialsJobs);
//# sourceMappingURL=essentials.jobs.js.map