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
var EssentialsService_1;
var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EssentialsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const camerpay_service_1 = require("../payments/services/camerpay.service");
const user_schema_1 = require("../users/schemas/user.schema");
const digital_lease_schema_1 = require("../digital-lease/schemas/digital-lease.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const essentials_util_1 = require("./essentials.util");
const essentials_schema_1 = require("./schemas/essentials.schema");
const catalogue_1 = require("./seed/catalogue");
const COUNTRY = 'CM';
const ORDER_TTL_MS = 30 * 60_000;
const LIVE = ['accepted', 'packed', 'out'];
let EssentialsService = EssentialsService_1 = class EssentialsService {
    markets;
    itemTypes;
    templates;
    shops;
    kitOffers;
    itemOffers;
    carts;
    orders;
    interest;
    users;
    leases;
    properties;
    notifications;
    moduleRef;
    logger = new common_1.Logger(EssentialsService_1.name);
    codeSecret;
    constructor(markets, itemTypes, templates, shops, kitOffers, itemOffers, carts, orders, interest, users, leases, properties, notifications, moduleRef, config) {
        this.markets = markets;
        this.itemTypes = itemTypes;
        this.templates = templates;
        this.shops = shops;
        this.kitOffers = kitOffers;
        this.itemOffers = itemOffers;
        this.carts = carts;
        this.orders = orders;
        this.interest = interest;
        this.users = users;
        this.leases = leases;
        this.properties = properties;
        this.notifications = notifications;
        this.moduleRef = moduleRef;
        this.codeSecret = config.get('ESSENTIALS_CODE_SECRET') || config.get('JWT_SECRET') || 'horohouse-essentials';
    }
    async onModuleInit() {
        try {
            await this.markets.updateOne({ country: COUNTRY }, { $setOnInsert: catalogue_1.CM_MARKET }, { upsert: true });
            await this.itemTypes.bulkWrite(catalogue_1.CM_ITEM_TYPES.map((t) => ({ updateOne: { filter: { key: t.key }, update: { $setOnInsert: t }, upsert: true } })));
            await this.templates.bulkWrite(catalogue_1.CM_KITS.map((k) => ({
                updateOne: { filter: { country: COUNTRY, key: k.key }, update: { $setOnInsert: { ...k, country: COUNTRY, isActive: true } }, upsert: true },
            })));
        }
        catch (err) {
            this.logger.error(`Essentials catalogue seed failed: ${err?.message ?? err}`);
        }
    }
    async market(country = COUNTRY) {
        const m = await this.markets.findOne({ country }).lean();
        return m ?? catalogue_1.CM_MARKET;
    }
    zoneFor(shop, city) {
        const key = (0, essentials_util_1.cityKey)(city);
        const zones = (shop?.zones ?? []).filter((z) => (z.cityKey ?? (0, essentials_util_1.cityKey)(z.city)) === key);
        if (!zones.length)
            return null;
        return zones.reduce((a, b) => (b.fee < a.fee ? b : a));
    }
    shopCard(shop, city) {
        const zone = city ? this.zoneFor(shop, city) : null;
        return {
            _id: String(shop._id),
            name: shop.name,
            slug: shop.slug,
            logo: shop.logo,
            photo: shop.photos?.[0],
            city: shop.city,
            rating: Math.round((shop.rating ?? 0) * 10) / 10,
            ratingCount: shop.ratingCount ?? 0,
            deliveredCount: shop.deliveredCount ?? 0,
            verified: shop.status === 'approved',
            minOrder: shop.minOrder ?? 0,
            delivery: zone ? { fee: zone.fee, minutes: zone.minutes } : null,
        };
    }
    async shopsIn(city) {
        const key = (0, essentials_util_1.cityKey)(city);
        if (!key)
            return [];
        return this.shops.find({ status: 'approved', paused: { $ne: true }, 'zones.cityKey': key }).lean();
    }
    async defaultCity(userId) {
        const lease = await this.currentLease(userId);
        if (lease?.city)
            return lease.city;
        const u = await this.users.findById(userId).select('city').lean();
        if (u?.city)
            return u.city;
        return 'Yaoundé';
    }
    async currentLease(userId) {
        if (!(0, mongoose_2.isValidObjectId)(userId))
            return null;
        const lease = await this.leases
            .findOne({ 'tenants.tenantUserId': new mongoose_2.Types.ObjectId(userId), status: { $in: [digital_lease_schema_1.LeaseStatus.ACTIVE, digital_lease_schema_1.LeaseStatus.PENDING_TENANT] } })
            .sort({ leaseStart: -1 })
            .select('propertyId leaseStart')
            .lean();
        if (!lease)
            return null;
        const p = await this.properties.findById(lease.propertyId).select('city address neighborhood').lean();
        if (!p)
            return null;
        return { leaseId: String(lease._id), city: p.city, address: p.address, district: p.neighborhood, start: lease.leaseStart };
    }
    async deliveryDefaults(userId) {
        const [lease, u] = await Promise.all([this.currentLease(userId), this.users.findById(userId).select('name phoneNumber city').lean()]);
        const today = new Date().toISOString().slice(0, 10);
        const start = lease?.start ? new Date(lease.start).toISOString().slice(0, 10) : undefined;
        const phone = /^\+?\d{8,15}$/.test(u?.phoneNumber ?? '') ? u.phoneNumber : '';
        return {
            name: u?.name ?? '',
            phone,
            address: lease?.address ?? '',
            district: lease?.district ?? '',
            city: lease?.city ?? u?.city ?? '',
            date: start && start > today ? start : undefined,
            leaseId: lease?.leaseId,
        };
    }
    async home(userId, cityIn) {
        const city = cityIn?.trim() || (await this.defaultCity(userId));
        const [market, shops, templates, types, cart, approvedCities] = await Promise.all([
            this.market(),
            this.shopsIn(city),
            this.templates.find({ country: COUNTRY, isActive: true }).sort({ order: 1 }).lean(),
            this.itemTypes.find().sort({ order: 1 }).lean(),
            this.carts.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).lean(),
            this.shops.distinct('zones.city', { status: 'approved', paused: { $ne: true } }),
        ]);
        const shopIds = shops.map((s) => s._id);
        const [kitOffers, itemCounts] = await Promise.all([
            this.kitOffers.find({ shopId: { $in: shopIds }, available: true }).select('templateId price shopId photos').lean(),
            this.itemOffers.aggregate([
                { $match: { shopId: { $in: shopIds }, isActive: true, stock: { $gt: 0 } } },
                { $group: { _id: '$itemTypeKey', n: { $sum: 1 } } },
            ]),
        ]);
        const typeByKey = new Map(types.map((t) => [t.key, t]));
        const catCount = {};
        for (const r of itemCounts) {
            const t = typeByKey.get(r._id);
            if (t)
                catCount[t.category] = (catCount[t.category] ?? 0) + r.n;
        }
        const kits = templates.map((t) => {
            const offers = kitOffers.filter((o) => String(o.templateId) === String(t._id));
            return {
                _id: String(t._id),
                key: t.key,
                name: t.name,
                description: t.description,
                icon: t.icon,
                image: t.image ?? offers.find((o) => o.photos?.length)?.photos?.[0],
                itemCount: (t.lines ?? []).reduce((n, l) => n + (l.qty ?? 1), 0),
                fromPrice: offers.length ? Math.min(...offers.map((o) => o.price)) : null,
                shopCount: offers.length,
                bestValue: t.key === 'arrival',
            };
        });
        const known = new Map();
        for (const c of [...(market.cities ?? []), ...approvedCities])
            if (c && !known.has((0, essentials_util_1.cityKey)(c)))
                known.set((0, essentials_util_1.cityKey)(c), c);
        const liveKeys = new Set(approvedCities.map(essentials_util_1.cityKey));
        const popular = types.filter((t) => itemCounts.some((r) => r._id === t.key)).slice(0, 12);
        const shopById = new Map(shops.map((s) => [String(s._id), s]));
        const someItems = await this.itemOffers.find({ shopId: { $in: shopIds }, isActive: true, stock: { $gt: 0 } }).sort({ updatedAt: -1 }).limit(40).lean();
        const popularItems = someItems
            .map((o) => this.itemCard(o, typeByKey.get(o.itemTypeKey), shopById.get(String(o.shopId)), city))
            .sort((a, b) => b.shop.rating - a.shop.rating || a.price - b.price)
            .slice(0, 6);
        const live = await this.orders
            .findOne({ userId: new mongoose_2.Types.ObjectId(userId), status: 'paid', 'parts.status': { $in: ['placed', ...LIVE] } })
            .sort({ createdAt: -1 })
            .lean();
        const livePart = live?.parts.find((p) => ['placed', ...LIVE].includes(p.status));
        const activeOrder = live && livePart
            ? {
                _id: String(live._id),
                number: live.number,
                status: livePart.status,
                shopName: livePart.shopName,
                iconKey: livePart.lines?.[0]?.iconKey,
                code: livePart.status !== 'placed' ? (0, essentials_util_1.deliveryCode)(this.codeSecret, String(livePart._id)) : undefined,
            }
            : null;
        return {
            city,
            currency: market.currency,
            serviceFee: market.serviceFee,
            cities: [...known.values()].map((name) => ({ name, live: liveKeys.has((0, essentials_util_1.cityKey)(name)) })),
            shopCount: shops.length,
            kits,
            categories: ['bedroom', 'kitchen', 'cleaning', 'furniture', 'study', 'bathroom'].map((key) => ({ key, count: catCount[key] ?? 0 })),
            popular: popular.map((t) => ({ key: t.key, name: t.name, icon: t.icon })),
            popularItems,
            activeOrder,
            cartCount: (cart?.lines ?? []).reduce((n, l) => n + (l.qty ?? 1), 0),
            wanted: !!(await this.interest.exists({ userId: new mongoose_2.Types.ObjectId(userId), city: (0, essentials_util_1.cityKey)(city) })),
        };
    }
    async kitTemplateOffers(templateId, city) {
        if (!(0, mongoose_2.isValidObjectId)(templateId))
            throw new common_1.NotFoundException('Kit not found');
        const t = await this.templates.findById(templateId).lean();
        if (!t)
            throw new common_1.NotFoundException('Kit not found');
        const shops = await this.shopsIn(city);
        const byId = new Map(shops.map((s) => [String(s._id), s]));
        const offers = await this.kitOffers.find({ templateId: t._id, shopId: { $in: shops.map((s) => s._id) }, available: true }).sort({ price: 1 }).lean();
        return {
            template: await this.templateView(t),
            offers: offers.map((o) => ({ _id: String(o._id), price: o.price, photos: o.photos ?? [], prepHours: o.prepHours, shop: this.shopCard(byId.get(String(o.shopId)), city) })),
        };
    }
    async templateView(t, offer) {
        const types = await this.itemTypes.find({ key: { $in: (t.lines ?? []).map((l) => l.itemTypeKey) } }).lean();
        const byKey = new Map(types.map((x) => [x.key, x]));
        return {
            _id: String(t._id),
            key: t.key,
            name: t.name,
            description: t.description,
            icon: t.icon,
            image: t.image,
            lines: (t.lines ?? []).map((l) => {
                const it = byKey.get(l.itemTypeKey);
                return {
                    itemTypeKey: l.itemTypeKey,
                    name: it?.name ?? (0, essentials_util_1.both)(l.itemTypeKey),
                    icon: it?.icon ?? '📦',
                    qty: l.qty,
                    removable: !!l.removable,
                    discount: offer ? Number(offer.removeDiscounts?.[l.itemTypeKey] ?? 0) : 0,
                    electrical: !!it?.electrical,
                };
            }),
            options: (t.options ?? []).map((o) => ({
                key: o.key,
                label: o.label,
                values: o.values.map((v) => ({ key: v.key, label: v.label, extra: offer ? Number(offer.optionPrices?.[`${o.key}:${v.key}`] ?? 0) : 0 })),
            })),
        };
    }
    async kitOffer(id, city) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException('Kit not found');
        const offer = await this.kitOffers.findById(id).lean();
        if (!offer)
            throw new common_1.NotFoundException('Kit not found');
        const [t, shop] = await Promise.all([this.templates.findById(offer.templateId).lean(), this.shops.findById(offer.shopId).lean()]);
        if (!t || !shop || shop.status !== 'approved')
            throw new common_1.NotFoundException('Kit not found');
        const here = await this.shopsIn(city);
        const others = await this.kitOffers.countDocuments({ templateId: offer.templateId, available: true, shopId: { $in: here.map((s) => s._id).filter((x) => String(x) !== String(shop._id)) } });
        const addOns = await this.itemOffers.find({ shopId: shop._id, isActive: true, stock: { $gt: 0 } }).sort({ price: 1 }).limit(8).lean();
        const addTypes = await this.typeMap(addOns.map((a) => a.itemTypeKey));
        const keys = (t.lines ?? []).map((l) => l.itemTypeKey);
        const singles = await this.itemOffers
            .find({ itemTypeKey: { $in: keys }, isActive: true, stock: { $gt: 0 }, shopId: { $in: here.map((s) => s._id) } })
            .select('itemTypeKey price shopId')
            .lean();
        const alone = new Map();
        for (const k of keys) {
            const mine = singles.filter((x) => x.itemTypeKey === k && String(x.shopId) === String(shop._id));
            const pool = mine.length ? mine : singles.filter((x) => x.itemTypeKey === k);
            if (pool.length)
                alone.set(k, Math.min(...pool.map((x) => x.price)));
        }
        const template = await this.templateView(t, offer);
        template.lines = template.lines.map((l) => ({ ...l, alonePrice: alone.get(l.itemTypeKey) ?? null }));
        return {
            _id: String(offer._id),
            price: offer.price,
            photos: offer.photos ?? [],
            available: offer.available && !shop.paused,
            prepHours: offer.prepHours,
            template,
            shop: this.shopCard(shop, city),
            otherShops: others,
            addOns: addOns.map((a) => this.itemCard(a, addTypes.get(a.itemTypeKey), shop, city)),
        };
    }
    async typeMap(keys) {
        const types = await this.itemTypes.find({ key: { $in: [...new Set(keys)] } }).lean();
        return new Map(types.map((t) => [t.key, t]));
    }
    itemCard(o, type, shop, city) {
        return {
            _id: String(o._id),
            itemTypeKey: o.itemTypeKey,
            typeName: type?.name ?? (0, essentials_util_1.both)(o.itemTypeKey),
            icon: type?.icon ?? '📦',
            size: type?.size ?? 'small',
            electrical: !!type?.electrical,
            title: o.title,
            brand: o.brand,
            price: o.price,
            photo: o.photos?.[0],
            stock: o.stock,
            isNew: !!o.createdAt && Date.now() - new Date(o.createdAt).getTime() < 21 * 86_400_000,
            colours: (o.options ?? [])
                .filter((op) => /colou?r|couleur/i.test(String(op.label ?? '')))
                .flatMap((op) => (op.values ?? []).map((v) => String(v.label)))
                .slice(0, 4),
            shop: this.shopCard(shop, city),
        };
    }
    async items(q) {
        const city = q.city?.trim() || 'Yaoundé';
        const shops = await this.shopsIn(city);
        const byId = new Map(shops.map((s) => [String(s._id), s]));
        const filter = { shopId: { $in: shops.map((s) => s._id) }, isActive: true, stock: { $gt: 0 } };
        const typeFilter = {};
        if (q.category)
            typeFilter.category = q.category;
        const text = q.q?.trim();
        if (text) {
            const rx = new RegExp((0, essentials_util_1.escapeRegex)((0, essentials_util_1.cityKey)(text)), 'i');
            const rxRaw = new RegExp((0, essentials_util_1.escapeRegex)(text), 'i');
            typeFilter.$or = [{ 'name.en': rxRaw }, { 'name.fr': rxRaw }, { 'keywords.en': rxRaw }, { 'keywords.fr': rxRaw }, { key: rx }];
        }
        let typeKeys = null;
        if (q.category || text)
            typeKeys = (await this.itemTypes.find(typeFilter).select('key').lean()).map((t) => t.key);
        if (text) {
            const rxRaw = new RegExp((0, essentials_util_1.escapeRegex)(text), 'i');
            filter.$or = [{ itemTypeKey: { $in: typeKeys ?? [] } }, { title: rxRaw }, { brand: rxRaw }];
            if (q.category) {
                const inCat = (await this.itemTypes.find({ category: q.category }).select('key').lean()).map((t) => t.key);
                filter.itemTypeKey = { $in: inCat };
            }
        }
        else if (typeKeys) {
            filter.itemTypeKey = { $in: typeKeys };
        }
        if (q.maxPrice)
            filter.price = { $lte: Number(q.maxPrice) };
        const offers = await this.itemOffers.find(filter).limit(120).lean();
        const types = await this.typeMap(offers.map((o) => o.itemTypeKey));
        let cards = offers.map((o) => this.itemCard(o, types.get(o.itemTypeKey), byId.get(String(o.shopId)), city));
        if (q.sort === 'rating')
            cards = cards.sort((a, b) => b.shop.rating - a.shop.rating || a.price - b.price);
        else if (q.sort === 'fast')
            cards = cards.sort((a, b) => (a.shop.delivery?.minutes ?? 1e9) - (b.shop.delivery?.minutes ?? 1e9) || a.price - b.price);
        else
            cards = cards.sort((a, b) => a.price - b.price);
        return { city, items: cards.slice(0, 60) };
    }
    async itemOffer(id, city) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException('Item not found');
        const o = await this.itemOffers.findById(id).lean();
        if (!o)
            throw new common_1.NotFoundException('Item not found');
        const [shop, type] = await Promise.all([this.shops.findById(o.shopId).lean(), this.itemTypes.findOne({ key: o.itemTypeKey }).lean()]);
        if (!shop || shop.status !== 'approved')
            throw new common_1.NotFoundException('Item not found');
        const here = await this.shopsIn(city);
        const byId = new Map(here.map((s) => [String(s._id), s]));
        const others = await this.itemOffers
            .find({ itemTypeKey: o.itemTypeKey, isActive: true, stock: { $gt: 0 }, _id: { $ne: o._id }, shopId: { $in: here.map((s) => s._id) } })
            .sort({ price: 1 })
            .limit(6)
            .lean();
        return {
            ...this.itemCard(o, type, shop, city),
            description: o.description,
            photos: o.photos ?? [],
            options: o.options ?? [],
            warrantyDays: o.warrantyDays,
            assembly: !!o.assembly,
            available: o.isActive && o.stock > 0 && !shop.paused,
            others: others.map((x) => this.itemCard(x, type, byId.get(String(x.shopId)), city)),
            lowest: others.length > 0 && others.every((x) => x.price >= o.price),
            together: await this.boughtWith(o, type, shop, city),
        };
    }
    async boughtWith(o, type, shop, city) {
        const list = await this.itemOffers
            .find({ shopId: shop._id, isActive: true, stock: { $gt: 0 }, _id: { $ne: o._id }, itemTypeKey: { $ne: o.itemTypeKey } })
            .limit(30)
            .lean();
        const types = await this.typeMap(list.map((x) => x.itemTypeKey));
        const cat = type?.category;
        return list
            .sort((a, b) => Number(types.get(b.itemTypeKey)?.category === cat) - Number(types.get(a.itemTypeKey)?.category === cat) || a.price - b.price)
            .slice(0, 6)
            .map((x) => this.itemCard(x, types.get(x.itemTypeKey), shop, city));
    }
    async itemTypeOffers(key, city) {
        const type = await this.itemTypes.findOne({ key }).lean();
        if (!type)
            throw new common_1.NotFoundException('Item not found');
        const shops = await this.shopsIn(city);
        const byId = new Map(shops.map((s) => [String(s._id), s]));
        const offers = await this.itemOffers.find({ itemTypeKey: key, isActive: true, stock: { $gt: 0 }, shopId: { $in: shops.map((s) => s._id) } }).sort({ price: 1 }).lean();
        return { type: { key: type.key, name: type.name, icon: type.icon }, items: offers.map((o) => this.itemCard(o, type, byId.get(String(o.shopId)), city)) };
    }
    async shopPage(slug, city) {
        const shop = await this.shops.findOne({ slug, status: 'approved' }).lean();
        if (!shop)
            throw new common_1.NotFoundException('Shop not found');
        const [kits, items, reviews] = await Promise.all([
            this.kitOffers.find({ shopId: shop._id, available: true }).lean(),
            this.itemOffers.find({ shopId: shop._id, isActive: true, stock: { $gt: 0 } }).sort({ price: 1 }).limit(60).lean(),
            this.orders.aggregate([
                { $match: { 'parts.shopId': shop._id } },
                { $unwind: '$parts' },
                { $match: { 'parts.shopId': shop._id, 'parts.rating': { $gte: 1 } } },
                { $sort: { 'parts.ratedAt': -1 } },
                { $limit: 20 },
                { $project: { rating: '$parts.rating', review: '$parts.review', at: { $ifNull: ['$parts.ratedAt', { $ifNull: ['$parts.deliveredAt', '$updatedAt'] }] }, name: '$recipient.name' } },
            ]),
        ]);
        const tpls = await this.templates.find({ _id: { $in: kits.map((k) => k.templateId) } }).lean();
        const tById = new Map(tpls.map((t) => [String(t._id), t]));
        const types = await this.typeMap(items.map((i) => i.itemTypeKey));
        return {
            shop: { ...this.shopCard(shop, city), about: shop.about, photos: shop.photos ?? [], openingHours: shop.openingHours, address: shop.address, zones: (shop.zones ?? []).map((z) => ({ city: z.city, fee: z.fee, minutes: z.minutes })) },
            kits: kits
                .filter((k) => tById.get(String(k.templateId)))
                .map((k) => {
                const t = tById.get(String(k.templateId));
                return { _id: String(k._id), key: t.key, name: t.name, icon: t.icon, price: k.price, photo: k.photos?.[0] ?? t.image };
            }),
            items: items.map((i) => this.itemCard(i, types.get(i.itemTypeKey), shop, city)),
            reviews: reviews.map((r) => ({ rating: r.rating, review: r.review, at: r.at, name: String(r.name ?? '').split(' ')[0] })),
        };
    }
    async addInterest(userId, city) {
        await this.interest.updateOne({ userId: new mongoose_2.Types.ObjectId(userId), city: (0, essentials_util_1.cityKey)(city) }, { $setOnInsert: { userId: new mongoose_2.Types.ObjectId(userId), city: (0, essentials_util_1.cityKey)(city) } }, { upsert: true });
        return { ok: true };
    }
    async getCart(userId) {
        const cart = await this.carts.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).lean();
        const city = cart?.city || (await this.defaultCity(userId));
        return this.cartView(city, cart?.lines ?? []);
    }
    async putCart(userId, dto) {
        const merged = [];
        for (const l of dto.lines) {
            const same = merged.find((m) => m.kind === l.kind && m.offerId === l.offerId && JSON.stringify(m.options ?? {}) === JSON.stringify(l.options ?? {}) && JSON.stringify([...(m.removed ?? [])].sort()) === JSON.stringify([...(l.removed ?? [])].sort()));
            if (same)
                same.qty = Math.min(20, same.qty + l.qty);
            else
                merged.push({ kind: l.kind, offerId: l.offerId, qty: l.qty, options: l.options ?? {}, removed: l.removed ?? [] });
        }
        await this.carts.updateOne({ userId: new mongoose_2.Types.ObjectId(userId) }, { $set: { city: dto.city.trim(), lines: merged } }, { upsert: true });
        return this.cartView(dto.city.trim(), merged);
    }
    async priceLines(city, lines) {
        const kitIds = lines.filter((l) => l.kind === 'kit' && (0, mongoose_2.isValidObjectId)(l.offerId)).map((l) => new mongoose_2.Types.ObjectId(l.offerId));
        const itemIds = lines.filter((l) => l.kind === 'item' && (0, mongoose_2.isValidObjectId)(l.offerId)).map((l) => new mongoose_2.Types.ObjectId(l.offerId));
        const [kits, items] = await Promise.all([this.kitOffers.find({ _id: { $in: kitIds } }).lean(), this.itemOffers.find({ _id: { $in: itemIds } }).lean()]);
        const tpls = await this.templates.find({ _id: { $in: kits.map((k) => k.templateId) } }).lean();
        const shops = await this.shops.find({ _id: { $in: [...kits, ...items].map((o) => o.shopId) } }).lean();
        const allTypeKeys = [...items.map((i) => i.itemTypeKey), ...tpls.flatMap((t) => t.lines.map((l) => l.itemTypeKey))];
        const types = await this.typeMap(allTypeKeys);
        const kitById = new Map(kits.map((k) => [String(k._id), k]));
        const itemById = new Map(items.map((i) => [String(i._id), i]));
        const tById = new Map(tpls.map((t) => [String(t._id), t]));
        const shopById = new Map(shops.map((s) => [String(s._id), s]));
        const name = (key) => types.get(key)?.name ?? (0, essentials_util_1.both)(key);
        return lines.map((l, index) => {
            const qty = Math.max(1, Math.min(20, Number(l.qty) || 1));
            if (l.kind === 'kit') {
                const o = kitById.get(l.offerId);
                const t = o && tById.get(String(o.templateId));
                const shop = o && shopById.get(String(o.shopId));
                if (!o || !t || !shop || !o.available || !t.isActive || shop.status !== 'approved' || shop.paused)
                    return { ...l, qty, index, ok: false, problem: 'gone', shopId: shop ? String(shop._id) : undefined };
                let unit = o.price;
                const choices = [];
                for (const opt of t.options ?? []) {
                    const val = opt.values.find((v) => v.key === l.options?.[opt.key]) ?? opt.values[0];
                    if (!val)
                        continue;
                    unit += Number(o.optionPrices?.[`${opt.key}:${val.key}`] ?? 0);
                    choices.push({ en: `${opt.label.en}: ${val.label.en}`, fr: `${opt.label.fr} : ${val.label.fr}` });
                }
                const removable = new Set((t.lines ?? []).filter((x) => x.removable).map((x) => x.itemTypeKey));
                const removed = [...new Set((l.removed ?? []).filter((k) => removable.has(k)))];
                for (const k of removed)
                    unit -= Number(o.removeDiscounts?.[k] ?? 0);
                unit = Math.max(0, (0, essentials_util_1.round)(unit));
                const contents = (t.lines ?? [])
                    .filter((x) => !removed.includes(x.itemTypeKey))
                    .map((x) => ({ en: `${x.qty} × ${name(x.itemTypeKey).en}`, fr: `${x.qty} × ${name(x.itemTypeKey).fr}` }));
                const problem = this.zoneFor(shop, city) ? undefined : 'no_delivery';
                return {
                    ...l, qty, removed, index, shopId: String(shop._id), ok: !problem, problem,
                    line: { kind: 'kit', offerId: String(o._id), name: t.name, icon: t.icon, iconKey: `kit:${t.key}`, photo: o.photos?.[0] ?? t.image, unitPrice: unit, qty, total: unit * qty, choices, removed: removed.map(name), contents },
                };
            }
            const o = itemById.get(l.offerId);
            const shop = o && shopById.get(String(o.shopId));
            const type = o && types.get(o.itemTypeKey);
            if (!o || !shop || !o.isActive || shop.status !== 'approved' || shop.paused)
                return { ...l, qty, index, ok: false, problem: 'gone', shopId: shop ? String(shop._id) : undefined };
            let unit = o.price;
            const choices = [];
            for (const opt of o.options ?? []) {
                const val = opt.values.find((v) => v.key === l.options?.[opt.key]) ?? opt.values[0];
                if (!val)
                    continue;
                unit += Number(val.extra ?? 0);
                choices.push((0, essentials_util_1.both)(`${opt.label}: ${val.label}`));
            }
            unit = (0, essentials_util_1.round)(unit);
            const problem = o.stock < qty ? 'stock' : !this.zoneFor(shop, city) ? 'no_delivery' : undefined;
            return {
                ...l, qty, index, shopId: String(shop._id), ok: !problem, problem, stock: o.stock,
                line: { kind: 'item', offerId: String(o._id), name: (0, essentials_util_1.both)(o.title), icon: type?.icon, iconKey: o.itemTypeKey, photo: o.photos?.[0], unitPrice: unit, qty, total: unit * qty, choices, removed: [], warrantyDays: o.warrantyDays },
            };
        });
    }
    async cartView(city, lines) {
        const [market, priced] = await Promise.all([this.market(), this.priceLines(city, lines)]);
        const shopIds = [...new Set(priced.map((p) => p.shopId).filter(Boolean))];
        const shops = await this.shops.find({ _id: { $in: shopIds.map((s) => new mongoose_2.Types.ObjectId(s)) } }).lean();
        const groups = shops.map((shop) => {
            const mine = priced.filter((p) => p.shopId === String(shop._id));
            const okLines = mine.filter((p) => p.ok);
            const subtotal = okLines.reduce((n, p) => n + (p.line?.total ?? 0), 0);
            const zone = this.zoneFor(shop, city);
            const belowMin = okLines.length > 0 && subtotal < (shop.minOrder ?? 0);
            return {
                shop: this.shopCard(shop, city),
                lines: mine.map((p) => ({ ...(p.line ?? {}), index: p.index, kind: p.kind, offerId: p.offerId, qty: p.qty, options: p.options ?? {}, removed: p.removed ?? [], removedNames: p.line?.removed ?? [], ok: p.ok, problem: p.problem, stock: p.stock })),
                subtotal,
                deliveryFee: okLines.length && zone ? zone.fee : 0,
                belowMin,
            };
        });
        const orphans = priced.filter((p) => !p.shopId).map((p) => ({ index: p.index, kind: p.kind, offerId: p.offerId, qty: p.qty, ok: false, problem: 'gone' }));
        const subtotal = groups.reduce((n, g) => n + g.subtotal, 0);
        const deliveryFees = groups.reduce((n, g) => n + g.deliveryFee, 0);
        const serviceFee = subtotal > 0 ? market.serviceFee : 0;
        const canOrder = subtotal > 0 && priced.every((p) => p.ok) && !groups.some((g) => g.belowMin);
        return {
            city,
            currency: market.currency,
            groups,
            orphans,
            count: priced.reduce((n, p) => n + p.qty, 0),
            subtotal,
            deliveryFees,
            serviceFee,
            total: subtotal + deliveryFees + serviceFee,
            canOrder,
        };
    }
    async createOrder(userId, dto) {
        const cart = await this.carts.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).lean();
        if (!cart?.lines?.length)
            throw new common_1.UnprocessableEntityException({ code: 'CART_EMPTY', message: 'Your cart is empty.' });
        const city = cart.city;
        const view = await this.cartView(city, cart.lines);
        if (!view.canOrder)
            throw new common_1.UnprocessableEntityException({ code: 'CART_PROBLEM', message: 'Some items in your cart need a change before ordering.' });
        const today = new Date().toISOString().slice(0, 10);
        const latest = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
        if (dto.date < today || dto.date > latest)
            throw new common_1.BadRequestException({ code: 'BAD_DATE', message: 'Pick a delivery date in the next 60 days.' });
        const u = await this.users.findById(userId).select('name phoneNumber').lean();
        const forSomeone = !!dto.recipientName?.trim() || !!dto.recipientPhone?.trim();
        const phone = (dto.recipientPhone?.trim() || (/^\+?\d{8,15}$/.test(u?.phoneNumber ?? '') ? u.phoneNumber : '')).replace(/\s/g, '');
        if (!phone)
            throw new common_1.BadRequestException({ code: 'PHONE_NEEDED', message: 'Add a phone number so the shop can call on delivery.' });
        const market = await this.market();
        const priced = await this.priceLines(city, cart.lines);
        const parts = view.groups.map((g) => {
            const lines = priced.filter((p) => p.shopId === g.shop._id && p.ok).map((p) => p.line);
            const subtotal = lines.reduce((n, l) => n + l.total, 0);
            const commission = (0, essentials_util_1.round)((subtotal * market.commissionPct) / 100);
            return {
                _id: new mongoose_2.Types.ObjectId(),
                shopId: new mongoose_2.Types.ObjectId(g.shop._id),
                shopName: g.shop.name,
                lines,
                subtotal,
                deliveryFee: g.deliveryFee,
                commission,
                net: subtotal - commission + g.deliveryFee,
                status: 'placed',
                timeline: [],
                codeTries: 0,
                payout: { status: 'none' },
            };
        });
        await this.orders.updateMany({ userId: new mongoose_2.Types.ObjectId(userId), status: 'pending_payment' }, { $set: { status: 'expired' } });
        const order = await this.orders.create({
            number: (0, essentials_util_1.orderNumber)(),
            userId: new mongoose_2.Types.ObjectId(userId),
            recipient: { name: (dto.recipientName?.trim() || u?.name || '').slice(0, 80), phone, forSomeoneElse: forSomeone },
            country: COUNTRY,
            currency: market.currency,
            delivery: { address: dto.address.trim(), city, district: dto.district?.trim(), date: dto.date, slot: dto.slot, note: dto.note?.trim(), leaseId: dto.leaseId },
            parts,
            subtotal: view.subtotal,
            deliveryFees: view.deliveryFees,
            serviceFee: view.serviceFee,
            total: view.total,
            commission: parts.reduce((n, p) => n + p.commission, 0),
            status: 'pending_payment',
            expiresAt: new Date(Date.now() + ORDER_TTL_MS),
        });
        return { _id: String(order._id), number: order.number, total: order.total, currency: order.currency, expiresAt: order.expiresAt };
    }
    async payable(userId, orderId) {
        if (!(0, mongoose_2.isValidObjectId)(orderId))
            throw new common_1.BadRequestException('Invalid order');
        const o = await this.orders.findById(orderId).lean();
        if (!o || String(o.userId) !== String(userId))
            throw new common_1.NotFoundException('Order not found');
        if (o.status === 'paid' || o.status === 'closed')
            throw new common_1.ConflictException({ code: 'ALREADY_PAID', message: 'This order is already paid.' });
        if (o.status !== 'pending_payment' || new Date(o.expiresAt).getTime() < Date.now()) {
            throw new common_1.UnprocessableEntityException({ code: 'ORDER_EXPIRED', message: 'This order expired. Place it again from your cart.' });
        }
        return { amount: o.total, label: `Essentials ${o.number}`, number: o.number };
    }
    async markPaid(orderId, info) {
        const now = info.paidAt ?? new Date();
        const o = await this.orders.findOneAndUpdate({ _id: orderId, status: { $in: ['pending_payment', 'expired'] } }, {
            $set: { status: 'paid', payment: { checkoutPaymentId: info.checkoutPaymentId, providerReference: info.providerReference, method: info.method, paidAt: now } },
            $push: { 'parts.$[].timeline': { status: 'placed', at: now } },
        }, { new: true });
        if (!o) {
            const existing = await this.orders.findById(orderId).select('status').lean();
            return existing && (existing.status === 'paid' || existing.status === 'closed') ? 'already_done' : 'not_possible';
        }
        try {
            for (const part of o.parts) {
                for (const l of part.lines) {
                    if (l.kind !== 'item')
                        continue;
                    const r = await this.itemOffers.updateOne({ _id: l.offerId, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } });
                    if (!r.modifiedCount)
                        await this.itemOffers.updateOne({ _id: l.offerId }, { $set: { stock: 0 } });
                }
            }
            const paidIds = new Set(o.parts.flatMap((p) => p.lines.map((l) => l.offerId)));
            const cart = await this.carts.findOne({ userId: o.userId }).lean();
            if (cart)
                await this.carts.updateOne({ _id: cart._id }, { $set: { lines: cart.lines.filter((l) => !paidIds.has(l.offerId)) } });
            const market = await this.market();
            for (const part of o.parts) {
                const shop = await this.shops.findById(part.shopId).select('ownerId').lean();
                if (shop?.ownerId) {
                    await this.notify(String(shop.ownerId), '/essentials/partner', { title: 'New order', message: `Order ${o.number}: ${this.money(part.subtotal)} for ${o.delivery.date}. Accept it within ${market.acceptHours} hours.` }, { title: 'Nouvelle commande', message: `Commande ${o.number} : ${this.money(part.subtotal)} pour le ${o.delivery.date}. Acceptez-la dans les ${market.acceptHours} heures.` }, { orderId: String(o._id), partId: String(part._id) });
                }
            }
            await this.notify(String(o.userId), `/essentials/orders/${o._id}`, { title: 'Order placed', message: `We sent order ${o.number} to the shop. You’ll hear from us when they accept it.` }, { title: 'Commande passée', message: `La commande ${o.number} est envoyée à la boutique. Nous vous prévenons dès qu’elle l’accepte.` }, { orderId: String(o._id) });
        }
        catch (err) {
            this.logger.error(`Order ${o.number} paid, follow-up failed: ${err?.message ?? err}`);
        }
        return 'activated';
    }
    money(n) {
        return `${Math.round(n).toLocaleString('fr-FR')} FCFA`;
    }
    async myOrders(userId) {
        const list = await this.orders
            .find({ userId: new mongoose_2.Types.ObjectId(userId), status: { $in: ['paid', 'closed', 'pending_payment'] } })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        return list.map((o) => ({
            _id: String(o._id),
            number: o.number,
            status: o.status,
            total: o.total,
            currency: o.currency,
            createdAt: o.createdAt,
            date: o.delivery?.date,
            icons: o.parts.flatMap((p) => p.lines.map((l) => l.iconKey)).filter(Boolean).slice(0, 4),
            itemCount: o.parts.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.qty, 0), 0),
            parts: o.parts.map((p) => ({ shopName: p.shopName, status: p.status })),
        }));
    }
    async myOrder(userId, id) {
        const o = await this.ownedOrder(userId, id);
        const market = await this.market();
        const shops = await this.shops.find({ _id: { $in: o.parts.map((p) => p.shopId) } }).select('name slug phone whatsapp logo rating ratingCount').lean();
        const sById = new Map(shops.map((s) => [String(s._id), s]));
        const now = Date.now();
        return {
            _id: String(o._id),
            number: o.number,
            status: o.status,
            currency: o.currency,
            recipient: o.recipient,
            delivery: o.delivery,
            subtotal: o.subtotal,
            deliveryFees: o.deliveryFees,
            serviceFee: o.serviceFee,
            total: o.total,
            createdAt: o.createdAt,
            paidAt: o.payment?.paidAt,
            expiresAt: o.expiresAt,
            parts: o.parts.map((p) => {
                const shop = sById.get(String(p.shopId));
                const live = o.status === 'paid' && ['placed', ...LIVE].includes(p.status);
                const deliveredAgo = p.deliveredAt ? now - new Date(p.deliveredAt).getTime() : Infinity;
                const inHold = deliveredAgo < market.holdHours * 3_600_000;
                const inWarranty = p.lines.some((l) => l.warrantyDays && deliveredAgo < l.warrantyDays * 86_400_000);
                return {
                    _id: String(p._id),
                    shop: { name: p.shopName, slug: shop?.slug, logo: shop?.logo, phone: live ? shop?.phone : undefined, whatsapp: live ? shop?.whatsapp : undefined },
                    lines: p.lines,
                    subtotal: p.subtotal,
                    deliveryFee: p.deliveryFee,
                    status: p.status,
                    timeline: p.timeline,
                    deliveryCode: live && p.status !== 'placed' ? (0, essentials_util_1.deliveryCode)(this.codeSecret, String(p._id)) : undefined,
                    cancelReason: p.cancelReason,
                    cancelledBy: p.cancelledBy,
                    refund: p.refund ? { amount: p.refund.amount, status: p.refund.status } : undefined,
                    dispute: p.dispute ? { reason: p.dispute.reason, status: p.dispute.status, decision: p.dispute.decision, note: p.dispute.note } : undefined,
                    rating: p.rating,
                    review: p.review,
                    canCancel: o.status === 'paid' && p.status === 'placed',
                    canReceive: o.status === 'paid' && LIVE.includes(p.status),
                    canDispute: p.status === 'delivered' && !p.dispute && (inHold || inWarranty),
                    canRate: (p.status === 'delivered' || (p.status === 'disputed' && p.dispute?.status === 'resolved')) && !p.rating,
                };
            }),
        };
    }
    async ownedOrder(userId, id) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException('Order not found');
        const o = await this.orders.findById(id);
        if (!o || String(o.userId) !== String(userId))
            throw new common_1.NotFoundException('Order not found');
        return o;
    }
    partOf(o, partId) {
        const p = o.parts.find((x) => String(x._id) === String(partId));
        if (!p)
            throw new common_1.NotFoundException('Order not found');
        return p;
    }
    async studentReceived(userId, orderId, partId) {
        const o = await this.ownedOrder(userId, orderId);
        const p = this.partOf(o, partId);
        if (!LIVE.includes(p.status))
            throw new common_1.ConflictException({ code: 'NOT_ON_THE_WAY', message: 'This part can’t be marked as received now.' });
        await this.markDelivered(o, p, 'student');
        return this.myOrder(userId, orderId);
    }
    async studentCancel(userId, orderId, partId) {
        const o = await this.ownedOrder(userId, orderId);
        const p = this.partOf(o, partId);
        if (o.status !== 'paid' || p.status !== 'placed') {
            throw new common_1.ConflictException({ code: 'TOO_LATE', message: 'The shop already accepted this order. Contact them, or report a problem after delivery.' });
        }
        await this.cancelPart(o, p, 'student', 'Cancelled by the student', ['placed']);
        return this.myOrder(userId, orderId);
    }
    async studentDispute(userId, orderId, partId, dto) {
        const o = await this.ownedOrder(userId, orderId);
        const p = this.partOf(o, partId);
        const view = await this.myOrder(userId, orderId);
        if (!view.parts.find((x) => x._id === String(partId))?.canDispute) {
            throw new common_1.ConflictException({ code: 'DISPUTE_CLOSED', message: 'The time to report a problem with this delivery is over.' });
        }
        const res = await this.orders.updateOne({ _id: o._id, parts: { $elemMatch: { _id: p._id, status: 'delivered', dispute: { $exists: false } } } }, {
            $set: {
                'parts.$.status': 'disputed',
                'parts.$.dispute': { reason: dto.reason, text: dto.text?.trim(), photos: dto.photos ?? [], openedAt: new Date(), status: 'open' },
                'parts.$.payout.status': 'held',
            },
            $push: { 'parts.$.timeline': { status: 'disputed', at: new Date() } },
        });
        if (!res.modifiedCount)
            throw new common_1.ConflictException({ code: 'DISPUTE_CLOSED', message: 'A problem was already reported for this delivery.' });
        const shop = await this.shops.findById(p.shopId).select('ownerId').lean();
        if (shop?.ownerId) {
            await this.notify(String(shop.ownerId), '/essentials/partner', { title: 'A customer reported a problem', message: `Order ${o.number}: HoroHouse will look at it and contact you.` }, { title: 'Un client a signalé un problème', message: `Commande ${o.number} : HoroHouse va l’examiner et vous contacter.` }, { orderId: String(o._id), partId: String(p._id) });
        }
        await this.notifications.notifyAdmins({
            title: 'Essentials dispute',
            message: `Order ${o.number} (${p.shopName}): ${dto.reason}${dto.text ? ` — ${dto.text.slice(0, 200)}` : ''}`,
            link: '/admin/essentials',
            metadata: { orderId: String(o._id), partId: String(p._id) },
        });
        return this.myOrder(userId, orderId);
    }
    async studentRate(userId, orderId, partId, dto) {
        const o = await this.ownedOrder(userId, orderId);
        const p = this.partOf(o, partId);
        const view = await this.myOrder(userId, orderId);
        if (!view.parts.find((x) => x._id === String(partId))?.canRate)
            throw new common_1.ConflictException({ code: 'CANT_RATE', message: 'You can rate this shop after delivery.' });
        const res = await this.orders.updateOne({ _id: o._id, parts: { $elemMatch: { _id: p._id, rating: { $exists: false } } } }, { $set: { 'parts.$.rating': dto.rating, 'parts.$.review': dto.review?.trim(), 'parts.$.ratedAt': new Date() } });
        if (res.modifiedCount) {
            const shop = await this.shops.findById(p.shopId).select('rating ratingCount').lean();
            if (shop) {
                const count = (shop.ratingCount ?? 0) + 1;
                const avg = ((shop.rating ?? 0) * (count - 1) + dto.rating) / count;
                await this.shops.updateOne({ _id: p.shopId }, { $set: { rating: avg, ratingCount: count } });
            }
        }
        return this.myOrder(userId, orderId);
    }
    checkCode(partId, code) {
        return (0, essentials_util_1.deliveryCode)(this.codeSecret, partId) === code;
    }
    async markDelivered(o, p, by) {
        const market = await this.market();
        const now = new Date();
        const res = await this.orders.updateOne({ _id: o._id, parts: { $elemMatch: { _id: p._id, status: { $in: LIVE } } } }, {
            $set: {
                'parts.$.status': 'delivered',
                'parts.$.deliveredAt': now,
                'parts.$.payout': { status: 'held', releaseAt: new Date(now.getTime() + market.holdHours * 3_600_000) },
            },
            $push: { 'parts.$.timeline': { status: 'delivered', at: now, note: by === 'student' ? 'confirmed by the customer' : undefined } },
        });
        if (!res.modifiedCount)
            throw new common_1.ConflictException({ code: 'NOT_ON_THE_WAY', message: 'This order isn’t on its way.' });
        await this.shops.updateOne({ _id: p.shopId }, { $inc: { deliveredCount: 1 } });
        await this.closeIfDone(String(o._id));
        await this.notify(String(o.userId), `/essentials/orders/${o._id}`, { title: 'Delivered', message: `${p.shopName} delivered your order ${o.number}. How was it? Rate the shop.` }, { title: 'Livré', message: `${p.shopName} a livré votre commande ${o.number}. Comment ça s’est passé ? Notez la boutique.` }, { orderId: String(o._id), partId: String(p._id) });
    }
    async step(o, p, from, to) {
        const now = new Date();
        const set = { 'parts.$.status': to };
        if (to === 'accepted')
            set['parts.$.acceptedAt'] = now;
        const res = await this.orders.updateOne({ _id: o._id, status: 'paid', parts: { $elemMatch: { _id: p._id, status: { $in: from } } } }, { $set: set, $push: { 'parts.$.timeline': { status: to, at: now } } });
        if (!res.modifiedCount)
            throw new common_1.ConflictException({ code: 'WRONG_STEP', message: 'This order has moved on. Refresh to see where it is.' });
        const texts = {
            accepted: [(0, essentials_util_1.both)('Order accepted'), (0, essentials_util_1.both)('Commande acceptée')],
            packed: [(0, essentials_util_1.both)('Order packed'), (0, essentials_util_1.both)('Commande prête')],
            out: [(0, essentials_util_1.both)('Out for delivery'), (0, essentials_util_1.both)('En cours de livraison')],
        };
        const msg = {
            accepted: [`${p.shopName} accepted order ${o.number}. Delivery on ${o.delivery.date}.`, `${p.shopName} a accepté la commande ${o.number}. Livraison le ${o.delivery.date}.`],
            packed: [`${p.shopName} packed your order ${o.number}.`, `${p.shopName} a préparé votre commande ${o.number}.`],
            out: [`${p.shopName} is on the way with order ${o.number}. Have your delivery code ready.`, `${p.shopName} est en route avec la commande ${o.number}. Préparez votre code de livraison.`],
        };
        if (texts[to]) {
            await this.notify(String(o.userId), `/essentials/orders/${o._id}`, { title: texts[to][0].en, message: msg[to][0] }, { title: texts[to][1].fr, message: msg[to][1] }, { orderId: String(o._id) });
        }
    }
    async cancelPart(o, p, by, reason, from) {
        const others = o.parts.filter((x) => String(x._id) !== String(p._id));
        const lastOne = others.every((x) => x.status === 'cancelled');
        const amount = p.subtotal + p.deliveryFee + (lastOne ? o.serviceFee : 0);
        const now = new Date();
        const res = await this.orders.updateOne({ _id: o._id, parts: { $elemMatch: { _id: p._id, status: { $in: from } } } }, {
            $set: {
                'parts.$.status': 'cancelled',
                'parts.$.cancelReason': reason,
                'parts.$.cancelledBy': by,
                'parts.$.payout': { status: 'none' },
                'parts.$.refund': { amount, status: 'pending' },
            },
            $push: { 'parts.$.timeline': { status: 'cancelled', at: now, note: reason } },
        });
        if (!res.modifiedCount)
            throw new common_1.ConflictException({ code: 'WRONG_STEP', message: 'This order has moved on. Refresh to see where it is.' });
        for (const l of p.lines)
            if (l.kind === 'item')
                await this.itemOffers.updateOne({ _id: l.offerId }, { $inc: { stock: l.qty } });
        await this.refund(String(o._id), String(p._id), amount, `HoroHouse ${o.number}: ${reason}`.slice(0, 120));
        await this.closeIfDone(String(o._id));
        const who = by === 'shop' ? `${p.shopName} couldn’t take this order` : by === 'system' ? `${p.shopName} didn’t accept in time` : 'The order was cancelled';
        const whoFr = by === 'shop' ? `${p.shopName} ne peut pas prendre cette commande` : by === 'system' ? `${p.shopName} n’a pas accepté à temps` : 'La commande est annulée';
        await this.notify(String(o.userId), `/essentials/orders/${o._id}`, { title: 'Order cancelled', message: `${who} (${o.number}). ${this.money(amount)} is on its way back to you.` }, { title: 'Commande annulée', message: `${whoFr} (${o.number}). ${this.money(amount)} vous est remboursé.` }, { orderId: String(o._id) });
        if (by !== 'shop') {
            const shop = await this.shops.findById(p.shopId).select('ownerId').lean();
            if (shop?.ownerId) {
                await this.notify(String(shop.ownerId), '/essentials/partner', { title: 'Order cancelled', message: `Order ${o.number} was cancelled: ${reason}.` }, { title: 'Commande annulée', message: `La commande ${o.number} est annulée : ${reason}.` }, { orderId: String(o._id) });
            }
        }
    }
    async refund(orderId, partId, amount, reason) {
        const o = await this.orders.findById(orderId).select('number payment').lean();
        const ref = o?.payment?.providerReference;
        const set = async (status, error) => {
            await this.orders.updateOne({ _id: orderId, 'parts._id': new mongoose_2.Types.ObjectId(partId) }, { $set: { 'parts.$.refund': { amount, status, error, at: new Date() } } });
        };
        if (!(amount > 0)) {
            await set('done');
            return true;
        }
        try {
            if (!ref)
                throw new Error('No CamerPay reference on this order');
            const camerPay = this.moduleRef.get(camerpay_service_1.CamerPayService, { strict: false });
            await camerPay.refundPayment(ref, amount, reason);
            await set('done');
            return true;
        }
        catch (err) {
            const msg = String(err?.message ?? err).slice(0, 300);
            await set('failed', msg);
            await this.notifications.notifyAdmins({
                title: 'Essentials refund failed',
                message: `Order ${o?.number}: refund of ${this.money(amount)} failed (${msg}). Refund the student in CamerPay, then mark it done in Admin → Essentials.`,
                link: '/admin/essentials',
                metadata: { orderId, partId, amount },
            });
            return false;
        }
    }
    async closeIfDone(orderId) {
        const o = await this.orders.findById(orderId).select('status parts.status parts.dispute').lean();
        if (!o || o.status !== 'paid')
            return;
        const done = o.parts.every((p) => p.status === 'cancelled' || p.status === 'delivered' || (p.status === 'disputed' && p.dispute?.status === 'resolved'));
        if (done)
            await this.orders.updateOne({ _id: orderId, status: 'paid' }, { $set: { status: 'closed' } });
    }
    async notify(userId, link, en, fr, metadata = {}) {
        try {
            await this.notifications.create({ userId, type: notification_schema_1.NotificationType.ESSENTIALS, title: en.title, message: en.message, link, metadata }, fr);
        }
        catch (err) {
            this.logger.warn(`Essentials notice to ${userId} failed: ${err?.message ?? err}`);
        }
    }
    async expireUnpaid() {
        const r = await this.orders.updateMany({ status: 'pending_payment', expiresAt: { $lt: new Date() } }, { $set: { status: 'expired' } });
        return r.modifiedCount;
    }
    async chaseShops() {
        const market = await this.market();
        const now = Date.now();
        const remindBefore = new Date(now - 30 * 60_000);
        const cancelBefore = new Date(now - market.acceptHours * 3_600_000);
        const orders = await this.orders.find({ status: 'paid', 'parts.status': 'placed', 'payment.paidAt': { $lt: remindBefore } }).limit(100);
        for (const o of orders) {
            for (const p of o.parts) {
                if (p.status !== 'placed')
                    continue;
                const paidAt = new Date(o.payment?.paidAt ?? o.createdAt ?? now);
                try {
                    if (paidAt < cancelBefore) {
                        await this.cancelPart(o, p, 'system', 'Not accepted in time', ['placed']);
                    }
                    else if (!p.remindedAt) {
                        await this.orders.updateOne({ _id: o._id, 'parts._id': p._id }, { $set: { 'parts.$.remindedAt': new Date() } });
                        const shop = await this.shops.findById(p.shopId).select('ownerId').lean();
                        if (shop?.ownerId) {
                            await this.notify(String(shop.ownerId), '/essentials/partner', { title: 'An order is waiting', message: `Order ${o.number} is waiting for you. Accept it soon or it will be cancelled.` }, { title: 'Une commande attend', message: `La commande ${o.number} vous attend. Acceptez-la vite, sinon elle sera annulée.` }, { orderId: String(o._id) });
                        }
                    }
                }
                catch (err) {
                    this.logger.warn(`Chasing part ${p._id} failed: ${err?.message ?? err}`);
                }
            }
        }
    }
    async releaseHeld() {
        const r = await this.orders.updateMany({ 'parts.payout.status': 'held' }, { $set: { 'parts.$[p].payout.status': 'ready' } }, { arrayFilters: [{ 'p.status': 'delivered', 'p.payout.status': 'held', 'p.payout.releaseAt': { $lte: new Date() } }] });
        return r.modifiedCount;
    }
    async orderWithPart(partId) {
        if (!(0, mongoose_2.isValidObjectId)(partId))
            throw new common_1.NotFoundException('Order not found');
        const o = await this.orders.findOne({ 'parts._id': new mongoose_2.Types.ObjectId(partId) });
        if (!o)
            throw new common_1.NotFoundException('Order not found');
        return { o, p: this.partOf(o, partId) };
    }
    assertOwner(shop, userId) {
        if (!shop || String(shop.ownerId) !== String(userId))
            throw new common_1.ForbiddenException('Not your shop');
    }
};
exports.EssentialsService = EssentialsService;
exports.EssentialsService = EssentialsService = EssentialsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(essentials_schema_1.EssMarket.name)),
    __param(1, (0, mongoose_1.InjectModel)(essentials_schema_1.EssItemType.name)),
    __param(2, (0, mongoose_1.InjectModel)(essentials_schema_1.EssKitTemplate.name)),
    __param(3, (0, mongoose_1.InjectModel)(essentials_schema_1.EssShop.name)),
    __param(4, (0, mongoose_1.InjectModel)(essentials_schema_1.EssKitOffer.name)),
    __param(5, (0, mongoose_1.InjectModel)(essentials_schema_1.EssItemOffer.name)),
    __param(6, (0, mongoose_1.InjectModel)(essentials_schema_1.EssCart.name)),
    __param(7, (0, mongoose_1.InjectModel)(essentials_schema_1.EssOrder.name)),
    __param(8, (0, mongoose_1.InjectModel)(essentials_schema_1.EssInterest.name)),
    __param(9, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(10, (0, mongoose_1.InjectModel)(digital_lease_schema_1.DigitalLease.name)),
    __param(11, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, typeof (_c = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _c : Object, typeof (_d = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _d : Object, typeof (_e = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _e : Object, typeof (_f = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _f : Object, typeof (_g = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _g : Object, typeof (_h = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _h : Object, typeof (_j = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _j : Object, typeof (_k = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _k : Object, typeof (_l = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _l : Object, typeof (_m = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _m : Object, notifications_service_1.NotificationsService,
        core_1.ModuleRef,
        config_1.ConfigService])
], EssentialsService);
//# sourceMappingURL=essentials.service.js.map