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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScheduleTourDto = void 0;
const class_validator_1 = require("class-validator");
const appointment_schema_1 = require("../schemas/appointment.schema");
class ScheduleTourDto {
    propertyId;
    agentId;
    startsAt;
    viewingDate;
    viewingTime;
    tourType;
    name;
    email;
    phone;
    message;
}
exports.ScheduleTourDto = ScheduleTourDto;
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "propertyId", void 0);
__decorate([
    (0, class_validator_1.IsMongoId)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "agentId", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "startsAt", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "viewingDate", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^\d{1,2}:\d{2}$/),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "viewingTime", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(appointment_schema_1.AppointmentType),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "tourType", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsEmail)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Length)(0, 30),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Length)(0, 1000),
    __metadata("design:type", String)
], ScheduleTourDto.prototype, "message", void 0);
//# sourceMappingURL=schedule-tour.dto.js.map