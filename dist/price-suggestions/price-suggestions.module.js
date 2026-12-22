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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceSuggestionsModule = exports.PriceSuggestionsController = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const co_hosts_module_1 = require("../co-hosts/co-hosts.module");
const payments_module_1 = require("../payments/payments.module");
const property_schema_1 = require("../properties/schemas/property.schema");
const room_schema_1 = require("../rooms/schemas/room.schema");
const price_suggestions_service_1 = require("./price-suggestions.service");
let PriceSuggestionsController = class PriceSuggestionsController {
    suggestions;
    constructor(suggestions) {
        this.suggestions = suggestions;
    }
    forListing(propertyId, req) {
        return this.suggestions.forListing(req.user, propertyId);
    }
};
exports.PriceSuggestionsController = PriceSuggestionsController;
__decorate([
    (0, common_1.Get)(':propertyId'),
    (0, swagger_1.ApiOperation)({ summary: 'A nightly price based on what similar listings ask (plans with smart pricing)' }),
    __param(0, (0, common_1.Param)('propertyId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PriceSuggestionsController.prototype, "forListing", null);
exports.PriceSuggestionsController = PriceSuggestionsController = __decorate([
    (0, swagger_1.ApiTags)('Price suggestions'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)('price-suggestions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [price_suggestions_service_1.PriceSuggestionsService])
], PriceSuggestionsController);
let PriceSuggestionsModule = class PriceSuggestionsModule {
};
exports.PriceSuggestionsModule = PriceSuggestionsModule;
exports.PriceSuggestionsModule = PriceSuggestionsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: property_schema_1.Property.name, schema: property_schema_1.PropertySchema },
                { name: room_schema_1.Room.name, schema: room_schema_1.RoomSchema },
            ]),
            payments_module_1.PaymentsModule,
            co_hosts_module_1.CoHostsModule,
        ],
        controllers: [PriceSuggestionsController],
        providers: [price_suggestions_service_1.PriceSuggestionsService],
    })
], PriceSuggestionsModule);
//# sourceMappingURL=price-suggestions.module.js.map