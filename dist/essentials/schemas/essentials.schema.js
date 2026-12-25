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
var _a, _b, _c, _d, _e, _f, _g, _h, _j;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EssInterestSchema = exports.EssInterest = exports.EssPayoutSchema = exports.EssPayout = exports.EssOrderSchema = exports.EssOrder = exports.EssCartSchema = exports.EssCart = exports.EssItemOfferSchema = exports.EssItemOffer = exports.EssKitOfferSchema = exports.EssKitOffer = exports.EssShopSchema = exports.EssShop = exports.EssKitTemplateSchema = exports.EssKitTemplate = exports.EssItemTypeSchema = exports.EssItemType = exports.ESS_CATEGORIES = exports.EssMarketSchema = exports.EssMarket = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let EssMarket = class EssMarket {
    country;
    name;
    currency;
    commissionPct;
    serviceFee;
    acceptHours;
    holdHours;
    cities;
    isActive;
};
exports.EssMarket = EssMarket;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], EssMarket.prototype, "country", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EssMarket.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'XAF' }),
    __metadata("design:type", String)
], EssMarket.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 12, min: 0, max: 50 }),
    __metadata("design:type", Number)
], EssMarket.prototype, "commissionPct", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 500, min: 0 }),
    __metadata("design:type", Number)
], EssMarket.prototype, "serviceFee", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 2, min: 1, max: 48 }),
    __metadata("design:type", Number)
], EssMarket.prototype, "acceptHours", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 48, min: 0, max: 336 }),
    __metadata("design:type", Number)
], EssMarket.prototype, "holdHours", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], EssMarket.prototype, "cities", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: true }),
    __metadata("design:type", Boolean)
], EssMarket.prototype, "isActive", void 0);
exports.EssMarket = EssMarket = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_markets', timestamps: true })
], EssMarket);
exports.EssMarketSchema = mongoose_1.SchemaFactory.createForClass(EssMarket);
exports.ESS_CATEGORIES = ['bedroom', 'kitchen', 'cleaning', 'furniture', 'study', 'bathroom'];
let EssItemType = class EssItemType {
    key;
    name;
    category;
    icon;
    size;
    electrical;
    keywords;
    order;
};
exports.EssItemType = EssItemType;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], EssItemType.prototype, "key", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], EssItemType.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: exports.ESS_CATEGORIES, required: true, index: true }),
    __metadata("design:type", String)
], EssItemType.prototype, "category", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '📦' }),
    __metadata("design:type", String)
], EssItemType.prototype, "icon", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['small', 'medium', 'large'], default: 'small' }),
    __metadata("design:type", String)
], EssItemType.prototype, "size", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    __metadata("design:type", Boolean)
], EssItemType.prototype, "electrical", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: { en: [], fr: [] } }),
    __metadata("design:type", Object)
], EssItemType.prototype, "keywords", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], EssItemType.prototype, "order", void 0);
exports.EssItemType = EssItemType = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_item_types', timestamps: true })
], EssItemType);
exports.EssItemTypeSchema = mongoose_1.SchemaFactory.createForClass(EssItemType);
let EssKitTemplate = class EssKitTemplate {
    country;
    key;
    name;
    description;
    icon;
    image;
    lines;
    options;
    isActive;
    order;
};
exports.EssKitTemplate = EssKitTemplate;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], EssKitTemplate.prototype, "country", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EssKitTemplate.prototype, "key", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], EssKitTemplate.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: { en: '', fr: '' } }),
    __metadata("design:type", Object)
], EssKitTemplate.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '🧺' }),
    __metadata("design:type", String)
], EssKitTemplate.prototype, "icon", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssKitTemplate.prototype, "image", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssKitTemplate.prototype, "lines", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssKitTemplate.prototype, "options", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: true }),
    __metadata("design:type", Boolean)
], EssKitTemplate.prototype, "isActive", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], EssKitTemplate.prototype, "order", void 0);
exports.EssKitTemplate = EssKitTemplate = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_kit_templates', timestamps: true })
], EssKitTemplate);
exports.EssKitTemplateSchema = mongoose_1.SchemaFactory.createForClass(EssKitTemplate);
exports.EssKitTemplateSchema.index({ country: 1, key: 1 }, { unique: true });
let EssShop = class EssShop {
    ownerId;
    name;
    slug;
    country;
    city;
    address;
    location;
    phone;
    whatsapp;
    about;
    logo;
    photos;
    documents;
    payoutMethod;
    zones;
    minOrder;
    openingHours;
    status;
    statusReason;
    paused;
    inviteCode;
    rating;
    ratingCount;
    deliveredCount;
    approvedAt;
    submittedAt;
    createdAt;
};
exports.EssShop = EssShop;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', index: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], EssShop.prototype, "ownerId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EssShop.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], EssShop.prototype, "slug", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'CM' }),
    __metadata("design:type", String)
], EssShop.prototype, "country", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], EssShop.prototype, "city", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], EssShop.prototype, "address", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], EssShop.prototype, "location", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], EssShop.prototype, "phone", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssShop.prototype, "whatsapp", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssShop.prototype, "about", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssShop.prototype, "logo", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], EssShop.prototype, "photos", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssShop.prototype, "documents", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], EssShop.prototype, "payoutMethod", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssShop.prototype, "zones", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0, min: 0 }),
    __metadata("design:type", Number)
], EssShop.prototype, "minOrder", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssShop.prototype, "openingHours", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['invited', 'pending', 'approved', 'rejected', 'suspended'], default: 'pending', index: true }),
    __metadata("design:type", String)
], EssShop.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssShop.prototype, "statusReason", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    __metadata("design:type", Boolean)
], EssShop.prototype, "paused", void 0);
__decorate([
    (0, mongoose_1.Prop)({ index: true, sparse: true }),
    __metadata("design:type", String)
], EssShop.prototype, "inviteCode", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], EssShop.prototype, "rating", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], EssShop.prototype, "ratingCount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0 }),
    __metadata("design:type", Number)
], EssShop.prototype, "deliveredCount", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], EssShop.prototype, "approvedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], EssShop.prototype, "submittedAt", void 0);
exports.EssShop = EssShop = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_shops', timestamps: true })
], EssShop);
exports.EssShopSchema = mongoose_1.SchemaFactory.createForClass(EssShop);
exports.EssShopSchema.index({ status: 1, 'zones.cityKey': 1 });
let EssKitOffer = class EssKitOffer {
    shopId;
    templateId;
    price;
    optionPrices;
    removeDiscounts;
    photos;
    available;
    prepHours;
};
exports.EssKitOffer = EssKitOffer;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'EssShop', required: true, index: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], EssKitOffer.prototype, "shopId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'EssKitTemplate', required: true, index: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], EssKitOffer.prototype, "templateId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true, min: 0 }),
    __metadata("design:type", Number)
], EssKitOffer.prototype, "price", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: {} }),
    __metadata("design:type", Object)
], EssKitOffer.prototype, "optionPrices", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: {} }),
    __metadata("design:type", Object)
], EssKitOffer.prototype, "removeDiscounts", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], EssKitOffer.prototype, "photos", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: true }),
    __metadata("design:type", Boolean)
], EssKitOffer.prototype, "available", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 24, min: 0 }),
    __metadata("design:type", Number)
], EssKitOffer.prototype, "prepHours", void 0);
exports.EssKitOffer = EssKitOffer = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_kit_offers', timestamps: true })
], EssKitOffer);
exports.EssKitOfferSchema = mongoose_1.SchemaFactory.createForClass(EssKitOffer);
exports.EssKitOfferSchema.index({ shopId: 1, templateId: 1 }, { unique: true });
let EssItemOffer = class EssItemOffer {
    shopId;
    itemTypeKey;
    title;
    brand;
    description;
    price;
    options;
    photos;
    stock;
    warrantyDays;
    assembly;
    isActive;
};
exports.EssItemOffer = EssItemOffer;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'EssShop', required: true, index: true }),
    __metadata("design:type", typeof (_d = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _d : Object)
], EssItemOffer.prototype, "shopId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], EssItemOffer.prototype, "itemTypeKey", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EssItemOffer.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssItemOffer.prototype, "brand", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], EssItemOffer.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true, min: 0 }),
    __metadata("design:type", Number)
], EssItemOffer.prototype, "price", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssItemOffer.prototype, "options", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], EssItemOffer.prototype, "photos", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, default: 0, min: 0 }),
    __metadata("design:type", Number)
], EssItemOffer.prototype, "stock", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, min: 0 }),
    __metadata("design:type", Number)
], EssItemOffer.prototype, "warrantyDays", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: false }),
    __metadata("design:type", Boolean)
], EssItemOffer.prototype, "assembly", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Boolean, default: true }),
    __metadata("design:type", Boolean)
], EssItemOffer.prototype, "isActive", void 0);
exports.EssItemOffer = EssItemOffer = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_item_offers', timestamps: true })
], EssItemOffer);
exports.EssItemOfferSchema = mongoose_1.SchemaFactory.createForClass(EssItemOffer);
let EssCart = class EssCart {
    userId;
    city;
    lines;
};
exports.EssCart = EssCart;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    __metadata("design:type", typeof (_e = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _e : Object)
], EssCart.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], EssCart.prototype, "city", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssCart.prototype, "lines", void 0);
exports.EssCart = EssCart = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_carts', timestamps: true })
], EssCart);
exports.EssCartSchema = mongoose_1.SchemaFactory.createForClass(EssCart);
let EssOrder = class EssOrder {
    number;
    userId;
    recipient;
    country;
    currency;
    delivery;
    parts;
    subtotal;
    deliveryFees;
    serviceFee;
    total;
    commission;
    payment;
    status;
    expiresAt;
    createdAt;
};
exports.EssOrder = EssOrder;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], EssOrder.prototype, "number", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, index: true }),
    __metadata("design:type", typeof (_f = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _f : Object)
], EssOrder.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], EssOrder.prototype, "recipient", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'CM' }),
    __metadata("design:type", String)
], EssOrder.prototype, "country", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'XAF' }),
    __metadata("design:type", String)
], EssOrder.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], EssOrder.prototype, "delivery", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssOrder.prototype, "parts", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssOrder.prototype, "subtotal", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssOrder.prototype, "deliveryFees", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssOrder.prototype, "serviceFee", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssOrder.prototype, "total", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssOrder.prototype, "commission", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], EssOrder.prototype, "payment", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['pending_payment', 'paid', 'expired', 'closed'], default: 'pending_payment', index: true }),
    __metadata("design:type", String)
], EssOrder.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date, required: true }),
    __metadata("design:type", Date)
], EssOrder.prototype, "expiresAt", void 0);
exports.EssOrder = EssOrder = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_orders', timestamps: true })
], EssOrder);
exports.EssOrderSchema = mongoose_1.SchemaFactory.createForClass(EssOrder);
exports.EssOrderSchema.index({ 'parts.shopId': 1, createdAt: -1 });
exports.EssOrderSchema.index({ 'parts._id': 1 });
exports.EssOrderSchema.index({ status: 1, expiresAt: 1 });
let EssPayout = class EssPayout {
    shopId;
    shopName;
    parts;
    gross;
    commission;
    net;
    status;
    reference;
    to;
    sentBy;
    sentAt;
    createdAt;
};
exports.EssPayout = EssPayout;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'EssShop', required: true, index: true }),
    __metadata("design:type", typeof (_g = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _g : Object)
], EssPayout.prototype, "shopId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], EssPayout.prototype, "shopName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Object], default: [] }),
    __metadata("design:type", Array)
], EssPayout.prototype, "parts", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssPayout.prototype, "gross", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssPayout.prototype, "commission", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Number, required: true }),
    __metadata("design:type", Number)
], EssPayout.prototype, "net", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['sent'], default: 'sent' }),
    __metadata("design:type", String)
], EssPayout.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EssPayout.prototype, "reference", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object }),
    __metadata("design:type", Object)
], EssPayout.prototype, "to", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId }),
    __metadata("design:type", typeof (_h = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _h : Object)
], EssPayout.prototype, "sentBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], EssPayout.prototype, "sentAt", void 0);
exports.EssPayout = EssPayout = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_payouts', timestamps: true })
], EssPayout);
exports.EssPayoutSchema = mongoose_1.SchemaFactory.createForClass(EssPayout);
let EssInterest = class EssInterest {
    userId;
    city;
};
exports.EssInterest = EssInterest;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_j = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _j : Object)
], EssInterest.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], EssInterest.prototype, "city", void 0);
exports.EssInterest = EssInterest = __decorate([
    (0, mongoose_1.Schema)({ collection: 'ess_interest', timestamps: true })
], EssInterest);
exports.EssInterestSchema = mongoose_1.SchemaFactory.createForClass(EssInterest);
exports.EssInterestSchema.index({ userId: 1, city: 1 }, { unique: true });
//# sourceMappingURL=essentials.schema.js.map