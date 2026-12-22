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
exports.EssentialsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const user_schema_1 = require("../users/schemas/user.schema");
const cloudinary_1 = require("../utils/cloudinary");
const essentials_dto_1 = require("./dto/essentials.dto");
const essentials_admin_service_1 = require("./essentials-admin.service");
const essentials_service_1 = require("./essentials.service");
const partner_service_1 = require("./partner.service");
const team_areas_1 = require("../auth/team-areas");
const uid = (req) => String(req.user?._id ?? req.user?.id ?? req.user?.userId ?? req.user?.sub);
const PHOTO_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const DOC_MIME_TYPES = [...PHOTO_MIME_TYPES, 'application/pdf'];
const MAX_BYTES = 10 * 1024 * 1024;
let EssentialsController = class EssentialsController {
    ess;
    partner;
    admin;
    constructor(ess, partner, admin) {
        this.ess = ess;
        this.partner = partner;
        this.admin = admin;
    }
    async upload(req, kind) {
        const data = await req.file({ limits: { fileSize: 15 * 1024 * 1024 } });
        if (!data)
            throw new common_1.BadRequestException('No file uploaded');
        const isDoc = kind === 'document';
        const mime = String(data.mimetype).toLowerCase();
        if (!(isDoc ? DOC_MIME_TYPES : PHOTO_MIME_TYPES).includes(mime))
            throw new common_1.BadRequestException(isDoc ? 'Upload a photo or a PDF' : 'Upload a photo (JPG, PNG, WEBP or HEIC)');
        const buffer = await data.toBuffer();
        if (buffer.length > MAX_BYTES)
            throw new common_1.BadRequestException('The file is too large (10 MB maximum)');
        const result = await (0, cloudinary_1.uploadBufferToCloudinary)(buffer, {
            folder: isDoc ? 'horohouse/essentials-documents' : 'horohouse/essentials',
            resourceType: mime === 'application/pdf' ? 'raw' : 'image',
        });
        return { url: result.secure_url };
    }
    adminOverview() { return this.admin.overview(); }
    adminShops(q) { return this.admin.shops(q); }
    adminInvite(dto) { return this.admin.invite(dto); }
    adminShopStatus(id, action, dto) {
        if (!['approve', 'reject', 'suspend', 'reinstate'].includes(action))
            throw new common_1.BadRequestException('Unknown action');
        return this.admin.setStatus(id, action, dto.reason);
    }
    adminCatalogue() { return this.admin.catalogue(); }
    adminMarket(dto) { return this.admin.updateMarket(dto); }
    adminNewTemplate(dto) { return this.admin.saveTemplate(null, dto); }
    adminEditTemplate(id, dto) { return this.admin.saveTemplate(id, dto); }
    adminNewItemType(dto) { return this.admin.saveItemType(null, dto); }
    adminEditItemType(key, dto) { return this.admin.saveItemType(key, dto); }
    adminOrders(q) { return this.admin.orders(q); }
    adminResolve(partId, dto) { return this.admin.resolveDispute(partId, dto); }
    adminRetryRefund(partId) { return this.admin.retryRefund(partId); }
    adminRefundDone(partId) { return this.admin.markRefunded(partId); }
    adminPayouts() { return this.admin.payoutsView(); }
    adminSendPayout(req, dto) { return this.admin.sendPayout(uid(req), dto); }
    adminInsights() { return this.admin.insights(); }
    myShop(req) { return this.partner.getShop(uid(req)); }
    apply(req, dto) { return this.partner.apply(uid(req), dto); }
    updateShop(req, dto) { return this.partner.updateShop(uid(req), dto); }
    partnerTemplates(req) { return this.partner.templates(uid(req)); }
    putKitOffer(req, templateId, dto) { return this.partner.putKitOffer(uid(req), templateId, dto); }
    removeKitOffer(req, templateId) { return this.partner.removeKitOffer(uid(req), templateId); }
    partnerItemTypes() { return this.partner.itemTypes(); }
    partnerItems(req) { return this.partner.myItems(uid(req)); }
    createItem(req, dto) { return this.partner.createItem(uid(req), dto); }
    updateItem(req, id, dto) { return this.partner.updateItem(uid(req), id, dto); }
    deleteItem(req, id) { return this.partner.deleteItem(uid(req), id); }
    partnerOrders(req, tab) {
        return this.partner.orders(uid(req), tab === 'active' || tab === 'done' ? tab : 'new');
    }
    partnerAct(req, partId, action, dto) {
        if (!['accept', 'decline', 'packed', 'out', 'delivered'].includes(action))
            throw new common_1.BadRequestException('Unknown action');
        return this.partner.act(uid(req), partId, action, dto);
    }
    partnerMoney(req) { return this.partner.money(uid(req)); }
    home(req, q) { return this.ess.home(uid(req), q.city); }
    deliveryDefaults(req) { return this.ess.deliveryDefaults(uid(req)); }
    kitOffers(id, q) { return this.ess.kitTemplateOffers(id, q.city ?? ''); }
    kitOffer(id, q) { return this.ess.kitOffer(id, q.city ?? ''); }
    items(q) { return this.ess.items(q); }
    itemOffer(id, q) { return this.ess.itemOffer(id, q.city ?? ''); }
    itemTypeOffers(key, q) { return this.ess.itemTypeOffers(key, q.city ?? ''); }
    shopPage(slug, q) { return this.ess.shopPage(slug, q.city ?? ''); }
    cart(req) { return this.ess.getCart(uid(req)); }
    putCart(req, dto) { return this.ess.putCart(uid(req), dto); }
    createOrder(req, dto) { return this.ess.createOrder(uid(req), dto); }
    myOrders(req) { return this.ess.myOrders(uid(req)); }
    myOrder(req, id) { return this.ess.myOrder(uid(req), id); }
    received(req, id, partId) { return this.ess.studentReceived(uid(req), id, partId); }
    cancel(req, id, partId) { return this.ess.studentCancel(uid(req), id, partId); }
    dispute(req, id, partId, dto) { return this.ess.studentDispute(uid(req), id, partId, dto); }
    rate(req, id, partId, dto) { return this.ess.studentRate(uid(req), id, partId, dto); }
    interest(req, dto) { return this.ess.addInterest(uid(req), dto.city); }
};
exports.EssentialsController = EssentialsController;
__decorate([
    (0, common_1.Post)('photos'),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload one photo or document (shop documents may be PDF)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('kind')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], EssentialsController.prototype, "upload", null);
__decorate([
    (0, common_1.Get)('admin/overview'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminOverview", null);
__decorate([
    (0, common_1.Get)('admin/shops'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.AdminShopsQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminShops", null);
__decorate([
    (0, common_1.Post)('admin/shops/invite'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.InviteShopDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminInvite", null);
__decorate([
    (0, common_1.Post)('admin/shops/:id/:action'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('action')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, essentials_dto_1.ReasonDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminShopStatus", null);
__decorate([
    (0, common_1.Get)('admin/catalogue'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminCatalogue", null);
__decorate([
    (0, common_1.Patch)('admin/market'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.MarketDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminMarket", null);
__decorate([
    (0, common_1.Post)('admin/templates'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.TemplateDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminNewTemplate", null);
__decorate([
    (0, common_1.Patch)('admin/templates/:id'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.TemplateDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminEditTemplate", null);
__decorate([
    (0, common_1.Post)('admin/item-types'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.ItemTypeDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminNewItemType", null);
__decorate([
    (0, common_1.Patch)('admin/item-types/:key'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Param)('key')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.ItemTypeDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminEditItemType", null);
__decorate([
    (0, common_1.Get)('admin/orders'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.AdminOrdersQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminOrders", null);
__decorate([
    (0, common_1.Post)('admin/parts/:partId/resolve'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials', 'finance_refunds'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('partId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.ResolveDisputeDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminResolve", null);
__decorate([
    (0, common_1.Post)('admin/parts/:partId/refund-retry'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials', 'finance_refunds'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('partId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminRetryRefund", null);
__decorate([
    (0, common_1.Post)('admin/parts/:partId/refund-done'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials', 'finance_refunds'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('partId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminRefundDone", null);
__decorate([
    (0, common_1.Get)('admin/payouts'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminPayouts", null);
__decorate([
    (0, common_1.Post)('admin/payouts'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials', 'finance_refunds'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.SendPayoutDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminSendPayout", null);
__decorate([
    (0, common_1.Get)('admin/insights'),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('essentials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "adminInsights", null);
__decorate([
    (0, common_1.Get)('partner/shop'),
    (0, swagger_1.ApiOperation)({ summary: 'My partner shop (or null)' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "myShop", null);
__decorate([
    (0, common_1.Post)('partner/apply'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Save or send my shop application (an invite code claims an invited shop)' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.ApplyShopDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "apply", null);
__decorate([
    (0, common_1.Patch)('partner/shop'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.UpdateShopDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "updateShop", null);
__decorate([
    (0, common_1.Get)('partner/templates'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerTemplates", null);
__decorate([
    (0, common_1.Put)('partner/kit-offers/:templateId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('templateId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, essentials_dto_1.KitOfferDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "putKitOffer", null);
__decorate([
    (0, common_1.Delete)('partner/kit-offers/:templateId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('templateId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "removeKitOffer", null);
__decorate([
    (0, common_1.Get)('partner/item-types'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerItemTypes", null);
__decorate([
    (0, common_1.Get)('partner/item-offers'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerItems", null);
__decorate([
    (0, common_1.Post)('partner/item-offers'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.ItemOfferDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "createItem", null);
__decorate([
    (0, common_1.Patch)('partner/item-offers/:id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, essentials_dto_1.ItemOfferDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "updateItem", null);
__decorate([
    (0, common_1.Delete)('partner/item-offers/:id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "deleteItem", null);
__decorate([
    (0, common_1.Get)('partner/orders'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('tab')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerOrders", null);
__decorate([
    (0, common_1.Post)('partner/parts/:partId/:action'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('partId')),
    __param(2, (0, common_1.Param)('action')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, essentials_dto_1.PartActionDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerAct", null);
__decorate([
    (0, common_1.Get)('partner/money'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "partnerMoney", null);
__decorate([
    (0, common_1.Get)('home'),
    (0, swagger_1.ApiOperation)({ summary: 'Kits with best prices, categories and cities for a delivery city' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "home", null);
__decorate([
    (0, common_1.Get)('delivery-defaults'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "deliveryDefaults", null);
__decorate([
    (0, common_1.Get)('kits/:templateId/offers'),
    __param(0, (0, common_1.Param)('templateId')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "kitOffers", null);
__decorate([
    (0, common_1.Get)('kit-offers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "kitOffer", null);
__decorate([
    (0, common_1.Get)('items'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [essentials_dto_1.ItemsQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "items", null);
__decorate([
    (0, common_1.Get)('item-offers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "itemOffer", null);
__decorate([
    (0, common_1.Get)('item-types/:key/offers'),
    __param(0, (0, common_1.Param)('key')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "itemTypeOffers", null);
__decorate([
    (0, common_1.Get)('shops/:slug'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, essentials_dto_1.CityQueryDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "shopPage", null);
__decorate([
    (0, common_1.Get)('cart'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "cart", null);
__decorate([
    (0, common_1.Put)('cart'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.PutCartDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "putCart", null);
__decorate([
    (0, common_1.Post)('orders'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Turn the cart into an order waiting for payment (then pay through /checkout with purpose "essentials")' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.CreateOrderDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "createOrder", null);
__decorate([
    (0, common_1.Get)('orders'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "myOrders", null);
__decorate([
    (0, common_1.Get)('orders/:id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "myOrder", null);
__decorate([
    (0, common_1.Post)('orders/:id/parts/:partId/received'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('partId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "received", null);
__decorate([
    (0, common_1.Post)('orders/:id/parts/:partId/cancel'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('partId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "cancel", null);
__decorate([
    (0, common_1.Post)('orders/:id/parts/:partId/dispute'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('partId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, essentials_dto_1.DisputeDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "dispute", null);
__decorate([
    (0, common_1.Post)('orders/:id/parts/:partId/rate'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('partId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, essentials_dto_1.RateDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "rate", null);
__decorate([
    (0, common_1.Post)('interest'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, essentials_dto_1.InterestDto]),
    __metadata("design:returntype", void 0)
], EssentialsController.prototype, "interest", null);
exports.EssentialsController = EssentialsController = __decorate([
    (0, swagger_1.ApiTags)('Essentials'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('essentials'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [essentials_service_1.EssentialsService,
        partner_service_1.PartnerService,
        essentials_admin_service_1.EssentialsAdminService])
], EssentialsController);
//# sourceMappingURL=essentials.controller.js.map