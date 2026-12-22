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
exports.ItemTypeDto = exports.TemplateDto = exports.TemplateLineDto = exports.MarketDto = exports.SendPayoutDto = exports.ResolveDisputeDto = exports.AdminOrdersQueryDto = exports.InviteShopDto = exports.ReasonDto = exports.AdminShopsQueryDto = exports.PartActionDto = exports.ItemOfferDto = exports.ItemOptionDto = exports.ItemOptionValueDto = exports.KitOfferDto = exports.UpdateShopDto = exports.ApplyShopDto = exports.ShopFieldsDto = exports.DocumentDto = exports.PayoutMethodDto = exports.ZoneDto = exports.InterestDto = exports.RateDto = exports.DisputeDto = exports.CreateOrderDto = exports.PutCartDto = exports.CartLineDto = exports.ItemsQueryDto = exports.CityQueryDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const essentials_schema_1 = require("../schemas/essentials.schema");
class CityQueryDto {
    city;
}
exports.CityQueryDto = CityQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CityQueryDto.prototype, "city", void 0);
class ItemsQueryDto extends CityQueryDto {
    q;
    category;
    sort;
    maxPrice;
}
exports.ItemsQueryDto = ItemsQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ItemsQueryDto.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)([...essentials_schema_1.ESS_CATEGORIES]),
    __metadata("design:type", String)
], ItemsQueryDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['price', 'rating', 'fast']),
    __metadata("design:type", String)
], ItemsQueryDto.prototype, "sort", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ItemsQueryDto.prototype, "maxPrice", void 0);
class CartLineDto {
    kind;
    offerId;
    qty;
    options;
    removed;
}
exports.CartLineDto = CartLineDto;
__decorate([
    (0, class_validator_1.IsIn)(['kit', 'item']),
    __metadata("design:type", String)
], CartLineDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], CartLineDto.prototype, "offerId", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(20),
    __metadata("design:type", Number)
], CartLineDto.prototype, "qty", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], CartLineDto.prototype, "options", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(40),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], CartLineDto.prototype, "removed", void 0);
class PutCartDto {
    city;
    lines;
}
exports.PutCartDto = PutCartDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], PutCartDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(40),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => CartLineDto),
    __metadata("design:type", Array)
], PutCartDto.prototype, "lines", void 0);
class CreateOrderDto {
    address;
    district;
    date;
    slot;
    note;
    leaseId;
    recipientName;
    recipientPhone;
}
exports.CreateOrderDto = CreateOrderDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['morning', 'afternoon', 'evening']),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "slot", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "leaseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "recipientName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[+\d\s]{9,16}$/),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "recipientPhone", void 0);
class DisputeDto {
    reason;
    text;
    photos;
}
exports.DisputeDto = DisputeDto;
__decorate([
    (0, class_validator_1.IsIn)(['missing', 'damaged', 'wrong', 'not_delivered', 'faulty', 'other']),
    __metadata("design:type", String)
], DisputeDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(800),
    __metadata("design:type", String)
], DisputeDto.prototype, "text", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(6),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], DisputeDto.prototype, "photos", void 0);
class RateDto {
    rating;
    review;
}
exports.RateDto = RateDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(5),
    __metadata("design:type", Number)
], RateDto.prototype, "rating", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], RateDto.prototype, "review", void 0);
class InterestDto {
    city;
}
exports.InterestDto = InterestDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], InterestDto.prototype, "city", void 0);
class ZoneDto {
    city;
    district;
    fee;
    minutes;
}
exports.ZoneDto = ZoneDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ZoneDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ZoneDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100_000),
    __metadata("design:type", Number)
], ZoneDto.prototype, "fee", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(15),
    (0, class_validator_1.Max)(60 * 24 * 7),
    __metadata("design:type", Number)
], ZoneDto.prototype, "minutes", void 0);
class PayoutMethodDto {
    provider;
    number;
    name;
}
exports.PayoutMethodDto = PayoutMethodDto;
__decorate([
    (0, class_validator_1.IsIn)(['mtn_momo', 'orange_money']),
    __metadata("design:type", String)
], PayoutMethodDto.prototype, "provider", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^[+\d\s]{9,16}$/),
    __metadata("design:type", String)
], PayoutMethodDto.prototype, "number", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], PayoutMethodDto.prototype, "name", void 0);
class DocumentDto {
    kind;
    url;
}
exports.DocumentDto = DocumentDto;
__decorate([
    (0, class_validator_1.IsIn)(['registration', 'id', 'other']),
    __metadata("design:type", String)
], DocumentDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], DocumentDto.prototype, "url", void 0);
class ShopFieldsDto {
    name;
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
}
exports.ShopFieldsDto = ShopFieldsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], ShopFieldsDto.prototype, "location", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[+\d\s]{9,16}$/),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[+\d\s]{0,16}$/),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "whatsapp", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(600),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "about", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "logo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(8),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], ShopFieldsDto.prototype, "photos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(6),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => DocumentDto),
    __metadata("design:type", Array)
], ShopFieldsDto.prototype, "documents", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => PayoutMethodDto),
    __metadata("design:type", PayoutMethodDto)
], ShopFieldsDto.prototype, "payoutMethod", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(30),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ZoneDto),
    __metadata("design:type", Array)
], ShopFieldsDto.prototype, "zones", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], ShopFieldsDto.prototype, "minOrder", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], ShopFieldsDto.prototype, "openingHours", void 0);
class ApplyShopDto extends ShopFieldsDto {
    inviteCode;
    submit;
}
exports.ApplyShopDto = ApplyShopDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(12),
    __metadata("design:type", String)
], ApplyShopDto.prototype, "inviteCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ApplyShopDto.prototype, "submit", void 0);
class UpdateShopDto extends ShopFieldsDto {
    paused;
}
exports.UpdateShopDto = UpdateShopDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateShopDto.prototype, "paused", void 0);
class KitOfferDto {
    price;
    optionPrices;
    removeDiscounts;
    photos;
    available;
    prepHours;
}
exports.KitOfferDto = KitOfferDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(5_000_000),
    __metadata("design:type", Number)
], KitOfferDto.prototype, "price", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], KitOfferDto.prototype, "optionPrices", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], KitOfferDto.prototype, "removeDiscounts", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(8),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], KitOfferDto.prototype, "photos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], KitOfferDto.prototype, "available", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(240),
    __metadata("design:type", Number)
], KitOfferDto.prototype, "prepHours", void 0);
class ItemOptionValueDto {
    key;
    label;
    extra;
}
exports.ItemOptionValueDto = ItemOptionValueDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], ItemOptionValueDto.prototype, "key", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ItemOptionValueDto.prototype, "label", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], ItemOptionValueDto.prototype, "extra", void 0);
class ItemOptionDto {
    key;
    label;
    values;
}
exports.ItemOptionDto = ItemOptionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], ItemOptionDto.prototype, "key", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ItemOptionDto.prototype, "label", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(12),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ItemOptionValueDto),
    __metadata("design:type", Array)
], ItemOptionDto.prototype, "values", void 0);
class ItemOfferDto {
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
}
exports.ItemOfferDto = ItemOfferDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ItemOfferDto.prototype, "itemTypeKey", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], ItemOfferDto.prototype, "title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ItemOfferDto.prototype, "brand", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(800),
    __metadata("design:type", String)
], ItemOfferDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(5_000_000),
    __metadata("design:type", Number)
], ItemOfferDto.prototype, "price", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(4),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ItemOptionDto),
    __metadata("design:type", Array)
], ItemOfferDto.prototype, "options", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(8),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], ItemOfferDto.prototype, "photos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100_000),
    __metadata("design:type", Number)
], ItemOfferDto.prototype, "stock", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(3650),
    __metadata("design:type", Number)
], ItemOfferDto.prototype, "warrantyDays", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ItemOfferDto.prototype, "assembly", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ItemOfferDto.prototype, "isActive", void 0);
class PartActionDto {
    reason;
    code;
}
exports.PartActionDto = PartActionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], PartActionDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}$/),
    __metadata("design:type", String)
], PartActionDto.prototype, "code", void 0);
class AdminShopsQueryDto {
    status;
    q;
}
exports.AdminShopsQueryDto = AdminShopsQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['invited', 'pending', 'approved', 'rejected', 'suspended']),
    __metadata("design:type", String)
], AdminShopsQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], AdminShopsQueryDto.prototype, "q", void 0);
class ReasonDto {
    reason;
}
exports.ReasonDto = ReasonDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], ReasonDto.prototype, "reason", void 0);
class InviteShopDto {
    name;
    city;
    phone;
}
exports.InviteShopDto = InviteShopDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], InviteShopDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], InviteShopDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[+\d\s]{9,16}$/),
    __metadata("design:type", String)
], InviteShopDto.prototype, "phone", void 0);
class AdminOrdersQueryDto {
    view;
    city;
}
exports.AdminOrdersQueryDto = AdminOrdersQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['late', 'disputed', 'active', 'done', 'all']),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "view", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], AdminOrdersQueryDto.prototype, "city", void 0);
class ResolveDisputeDto {
    decision;
    amount;
    note;
}
exports.ResolveDisputeDto = ResolveDisputeDto;
__decorate([
    (0, class_validator_1.IsIn)(['refund_full', 'refund_partial', 'no_refund']),
    __metadata("design:type", String)
], ResolveDisputeDto.prototype, "decision", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], ResolveDisputeDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], ResolveDisputeDto.prototype, "note", void 0);
class SendPayoutDto {
    shopId;
    reference;
}
exports.SendPayoutDto = SendPayoutDto;
__decorate([
    (0, class_validator_1.IsMongoId)(),
    __metadata("design:type", String)
], SendPayoutDto.prototype, "shopId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], SendPayoutDto.prototype, "reference", void 0);
class MarketDto {
    commissionPct;
    serviceFee;
    acceptHours;
    holdHours;
    cities;
}
exports.MarketDto = MarketDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], MarketDto.prototype, "commissionPct", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100_000),
    __metadata("design:type", Number)
], MarketDto.prototype, "serviceFee", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(48),
    __metadata("design:type", Number)
], MarketDto.prototype, "acceptHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(336),
    __metadata("design:type", Number)
], MarketDto.prototype, "holdHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(80),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], MarketDto.prototype, "cities", void 0);
class TemplateLineDto {
    itemTypeKey;
    qty;
    removable;
}
exports.TemplateLineDto = TemplateLineDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], TemplateLineDto.prototype, "itemTypeKey", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], TemplateLineDto.prototype, "qty", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], TemplateLineDto.prototype, "removable", void 0);
class TemplateDto {
    key;
    name;
    description;
    icon;
    image;
    lines;
    options;
    isActive;
    order;
}
exports.TemplateDto = TemplateDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], TemplateDto.prototype, "key", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], TemplateDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], TemplateDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(8),
    __metadata("design:type", String)
], TemplateDto.prototype, "icon", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], TemplateDto.prototype, "image", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(40),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => TemplateLineDto),
    __metadata("design:type", Array)
], TemplateDto.prototype, "lines", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(4),
    __metadata("design:type", Array)
], TemplateDto.prototype, "options", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], TemplateDto.prototype, "isActive", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], TemplateDto.prototype, "order", void 0);
class ItemTypeDto {
    key;
    name;
    category;
    icon;
    size;
    electrical;
    keywords;
}
exports.ItemTypeDto = ItemTypeDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^[a-z0-9_]{2,40}$/),
    __metadata("design:type", String)
], ItemTypeDto.prototype, "key", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], ItemTypeDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)([...essentials_schema_1.ESS_CATEGORIES]),
    __metadata("design:type", String)
], ItemTypeDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(8),
    __metadata("design:type", String)
], ItemTypeDto.prototype, "icon", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['small', 'medium', 'large']),
    __metadata("design:type", String)
], ItemTypeDto.prototype, "size", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ItemTypeDto.prototype, "electrical", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], ItemTypeDto.prototype, "keywords", void 0);
//# sourceMappingURL=essentials.dto.js.map