import { AdminOrdersQueryDto, AdminShopsQueryDto, ApplyShopDto, CityQueryDto, CreateOrderDto, DisputeDto, InterestDto, InviteShopDto, ItemOfferDto, ItemsQueryDto, ItemTypeDto, KitOfferDto, MarketDto, PartActionDto, PutCartDto, RateDto, ReasonDto, ResolveDisputeDto, SendPayoutDto, TemplateDto, UpdateShopDto } from './dto/essentials.dto';
import { EssentialsAdminService } from './essentials-admin.service';
import { EssentialsService } from './essentials.service';
import { PartnerService } from './partner.service';
export declare class EssentialsController {
    private readonly ess;
    private readonly partner;
    private readonly admin;
    constructor(ess: EssentialsService, partner: PartnerService, admin: EssentialsAdminService);
    upload(req: any, kind?: string): Promise<{
        url: any;
    }>;
    adminOverview(): Promise<{
        pendingShops: number;
        approvedShops: number;
        openDisputes: number;
        lateOrders: number;
        readyPayouts: number;
        failedRefunds: number;
    }>;
    adminShops(q: AdminShopsQueryDto): Promise<any[]>;
    adminInvite(dto: InviteShopDto): Promise<{
        _id: string;
        inviteCode: string;
    }>;
    adminShopStatus(id: string, action: string, dto: ReasonDto): Promise<{
        ok: boolean;
        status: "rejected" | "approved" | "suspended";
    }>;
    adminCatalogue(): Promise<{
        market: import("./schemas/essentials.schema").EssMarket;
        templates: any[];
        itemTypes: any[];
    }>;
    adminMarket(dto: MarketDto): Promise<import("./schemas/essentials.schema").EssMarket>;
    adminNewTemplate(dto: TemplateDto): Promise<{
        _id: string;
    }>;
    adminEditTemplate(id: string, dto: TemplateDto): Promise<{
        _id: string;
    }>;
    adminNewItemType(dto: ItemTypeDto): Promise<{
        key: string;
    }>;
    adminEditItemType(key: string, dto: ItemTypeDto): Promise<{
        key: string;
    }>;
    adminOrders(q: AdminOrdersQueryDto): Promise<any[]>;
    adminResolve(partId: string, dto: ResolveDisputeDto): Promise<{
        ok: boolean;
        refunded: number;
    }>;
    adminRetryRefund(partId: string): Promise<{
        ok: boolean;
    }>;
    adminRefundDone(partId: string): Promise<{
        ok: boolean;
    }>;
    adminPayouts(): Promise<{
        ready: {
            shopId: string;
            shopName: any;
            gross: any;
            commission: any;
            net: any;
            count: any;
            payoutMethod: any;
        }[];
        history: any[];
    }>;
    adminSendPayout(req: any, dto: SendPayoutDto): Promise<{
        _id: string;
        net: number;
        count: number;
    }>;
    adminInsights(): Promise<{
        last30: {
            orders: any;
            sales: any;
            revenue: any;
        };
        byCity: {
            city: any;
            orders: any;
            total: any;
        }[];
        top: {
            name: any;
            icon: any;
            iconKey: any;
            qty: any;
        }[];
        demand: {
            city: any;
            count: any;
        }[];
    }>;
    myShop(req: any): Promise<{
        shop: {
            _id: string;
            name: any;
            slug: any;
            country: any;
            city: any;
            address: any;
            location: any;
            phone: any;
            whatsapp: any;
            about: any;
            logo: any;
            photos: any;
            documents: any;
            payoutMethod: any;
            zones: any;
            minOrder: any;
            openingHours: any;
            status: any;
            statusReason: any;
            paused: boolean;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            submittedAt: any;
            approvedAt: any;
        } | null;
    }>;
    apply(req: any, dto: ApplyShopDto): Promise<{
        shop: {
            _id: string;
            name: any;
            slug: any;
            country: any;
            city: any;
            address: any;
            location: any;
            phone: any;
            whatsapp: any;
            about: any;
            logo: any;
            photos: any;
            documents: any;
            payoutMethod: any;
            zones: any;
            minOrder: any;
            openingHours: any;
            status: any;
            statusReason: any;
            paused: boolean;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            submittedAt: any;
            approvedAt: any;
        } | null;
    }>;
    updateShop(req: any, dto: UpdateShopDto): Promise<{
        shop: {
            _id: string;
            name: any;
            slug: any;
            country: any;
            city: any;
            address: any;
            location: any;
            phone: any;
            whatsapp: any;
            about: any;
            logo: any;
            photos: any;
            documents: any;
            payoutMethod: any;
            zones: any;
            minOrder: any;
            openingHours: any;
            status: any;
            statusReason: any;
            paused: boolean;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            submittedAt: any;
            approvedAt: any;
        } | null;
    }>;
    partnerTemplates(req: any): Promise<{
        _id: string;
        key: any;
        name: any;
        icon: any;
        lines: any;
        options: any;
        offer: {
            _id: string;
            price: any;
            optionPrices: any;
            removeDiscounts: any;
            photos: any;
            available: any;
            prepHours: any;
        } | null;
    }[]>;
    putKitOffer(req: any, templateId: string, dto: KitOfferDto): Promise<{
        _id: string;
        key: any;
        name: any;
        icon: any;
        lines: any;
        options: any;
        offer: {
            _id: string;
            price: any;
            optionPrices: any;
            removeDiscounts: any;
            photos: any;
            available: any;
            prepHours: any;
        } | null;
    }[]>;
    removeKitOffer(req: any, templateId: string): Promise<{
        _id: string;
        key: any;
        name: any;
        icon: any;
        lines: any;
        options: any;
        offer: {
            _id: string;
            price: any;
            optionPrices: any;
            removeDiscounts: any;
            photos: any;
            available: any;
            prepHours: any;
        } | null;
    }[]>;
    partnerItemTypes(): Promise<{
        key: any;
        name: any;
        category: any;
        icon: any;
        size: any;
        electrical: any;
    }[]>;
    partnerItems(req: any): Promise<any[]>;
    createItem(req: any, dto: ItemOfferDto): Promise<any[]>;
    updateItem(req: any, id: string, dto: ItemOfferDto): Promise<any[]>;
    deleteItem(req: any, id: string): Promise<any[]>;
    partnerOrders(req: any, tab?: string): Promise<{
        counts: {
            new: any;
            active: any;
        };
        orders: any[];
    }>;
    partnerAct(req: any, partId: string, action: string, dto: PartActionDto): Promise<{
        orderId: string;
        partId: string;
        number: any;
        status: any;
        lines: any;
        subtotal: any;
        deliveryFee: any;
        commission: any;
        net: any;
        timeline: any;
        paidAt: any;
        delivery: {
            address?: any;
            note?: any;
            city: any;
            district: any;
            date: any;
            slot: any;
        };
        recipient: any;
        cancelReason: any;
        dispute: {
            reason: any;
            text: any;
            photos: any;
            status: any;
            decision: any;
            note: any;
        } | undefined;
        rating: any;
        review: any;
        payout: {
            status: any;
            releaseAt: any;
        };
        codeLocked: boolean;
    }>;
    partnerMoney(req: any): Promise<{
        held: any;
        ready: any;
        paid: any;
        payoutMethod: {
            provider: "mtn_momo" | "orange_money";
            number: string;
            name: string;
        } | undefined;
        payouts: {
            _id: string;
            gross: any;
            commission: any;
            net: any;
            reference: any;
            sentAt: any;
            orders: any;
        }[];
    }>;
    home(req: any, q: CityQueryDto): Promise<{
        city: string;
        currency: string;
        serviceFee: number;
        cities: {
            name: string;
            live: boolean;
        }[];
        shopCount: number;
        kits: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            itemCount: any;
            fromPrice: number | null;
            shopCount: number;
            bestValue: boolean;
        }[];
        categories: {
            key: string;
            count: number;
        }[];
        popular: {
            key: any;
            name: any;
            icon: any;
        }[];
        popularItems: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        activeOrder: {
            _id: string;
            number: any;
            status: any;
            shopName: any;
            iconKey: any;
            code: string | undefined;
        } | null;
        cartCount: number;
        wanted: boolean;
    }>;
    deliveryDefaults(req: any): Promise<{
        name: any;
        phone: any;
        address: string;
        district: string;
        city: any;
        date: string | undefined;
        leaseId: string | undefined;
    }>;
    kitOffers(id: string, q: CityQueryDto): Promise<{
        template: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            lines: any;
            options: any;
        };
        offers: {
            _id: string;
            price: number;
            photos: string[];
            prepHours: number;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    kitOffer(id: string, q: CityQueryDto): Promise<{
        _id: string;
        price: any;
        photos: any;
        available: any;
        prepHours: any;
        template: {
            _id: string;
            key: any;
            name: any;
            description: any;
            icon: any;
            image: any;
            lines: any;
            options: any;
        };
        shop: {
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
        otherShops: number;
        addOns: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    items(q: ItemsQueryDto): Promise<{
        city: string;
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    itemOffer(id: string, q: CityQueryDto): Promise<{
        description: any;
        photos: any;
        options: any;
        warrantyDays: any;
        assembly: boolean;
        available: any;
        others: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        lowest: boolean;
        together: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        _id: string;
        itemTypeKey: any;
        typeName: any;
        icon: any;
        size: any;
        electrical: boolean;
        title: any;
        brand: any;
        price: any;
        photo: any;
        stock: any;
        isNew: boolean;
        colours: any;
        shop: {
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
    }>;
    itemTypeOffers(key: string, q: CityQueryDto): Promise<{
        type: {
            key: any;
            name: any;
            icon: any;
        };
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
    }>;
    shopPage(slug: string, q: CityQueryDto): Promise<{
        shop: {
            about: any;
            photos: any;
            openingHours: any;
            address: any;
            zones: any;
            _id: string;
            name: any;
            slug: any;
            logo: any;
            photo: any;
            city: any;
            rating: number;
            ratingCount: any;
            deliveredCount: any;
            verified: boolean;
            minOrder: any;
            delivery: {
                fee: any;
                minutes: any;
            } | null;
        };
        kits: {
            _id: string;
            key: any;
            name: any;
            icon: any;
            price: number;
            photo: string;
        }[];
        items: {
            _id: string;
            itemTypeKey: any;
            typeName: any;
            icon: any;
            size: any;
            electrical: boolean;
            title: any;
            brand: any;
            price: any;
            photo: any;
            stock: any;
            isNew: boolean;
            colours: any;
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
        }[];
        reviews: {
            rating: any;
            review: any;
            at: any;
            name: string;
        }[];
    }>;
    cart(req: any): Promise<{
        city: string;
        currency: string;
        groups: {
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
            lines: {
                index: number;
                kind: "kit" | "item";
                offerId: string;
                qty: number;
                options: Record<string, string>;
                removed: string[];
                removedNames: import("./schemas/essentials.schema").Lang2[];
                ok: boolean;
                problem: import("./essentials.service").Problem | undefined;
                stock: number | undefined;
                name?: import("./schemas/essentials.schema").Lang2 | undefined;
                icon?: string;
                iconKey?: string;
                photo?: string;
                unitPrice?: number | undefined;
                total?: number | undefined;
                choices?: import("./schemas/essentials.schema").Lang2[] | undefined;
                contents?: import("./schemas/essentials.schema").Lang2[];
                warrantyDays?: number;
            }[];
            subtotal: number;
            deliveryFee: any;
            belowMin: boolean;
        }[];
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: import("./essentials.service").Problem;
        }[];
        count: number;
        subtotal: number;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    putCart(req: any, dto: PutCartDto): Promise<{
        city: string;
        currency: string;
        groups: {
            shop: {
                _id: string;
                name: any;
                slug: any;
                logo: any;
                photo: any;
                city: any;
                rating: number;
                ratingCount: any;
                deliveredCount: any;
                verified: boolean;
                minOrder: any;
                delivery: {
                    fee: any;
                    minutes: any;
                } | null;
            };
            lines: {
                index: number;
                kind: "kit" | "item";
                offerId: string;
                qty: number;
                options: Record<string, string>;
                removed: string[];
                removedNames: import("./schemas/essentials.schema").Lang2[];
                ok: boolean;
                problem: import("./essentials.service").Problem | undefined;
                stock: number | undefined;
                name?: import("./schemas/essentials.schema").Lang2 | undefined;
                icon?: string;
                iconKey?: string;
                photo?: string;
                unitPrice?: number | undefined;
                total?: number | undefined;
                choices?: import("./schemas/essentials.schema").Lang2[] | undefined;
                contents?: import("./schemas/essentials.schema").Lang2[];
                warrantyDays?: number;
            }[];
            subtotal: number;
            deliveryFee: any;
            belowMin: boolean;
        }[];
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: import("./essentials.service").Problem;
        }[];
        count: number;
        subtotal: number;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    createOrder(req: any, dto: CreateOrderDto): Promise<{
        _id: string;
        number: string;
        total: number;
        currency: string;
        expiresAt: Date;
    }>;
    myOrders(req: any): Promise<{
        _id: string;
        number: any;
        status: any;
        total: any;
        currency: any;
        createdAt: any;
        date: any;
        icons: any;
        itemCount: any;
        parts: any;
    }[]>;
    myOrder(req: any, id: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    received(req: any, id: string, partId: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    cancel(req: any, id: string, partId: string): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    dispute(req: any, id: string, partId: string, dto: DisputeDto): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    rate(req: any, id: string, partId: string, dto: RateDto): Promise<{
        _id: string;
        number: any;
        status: any;
        currency: any;
        recipient: any;
        delivery: any;
        subtotal: any;
        deliveryFees: any;
        serviceFee: any;
        total: any;
        createdAt: any;
        paidAt: any;
        expiresAt: any;
        parts: any;
    }>;
    interest(req: any, dto: InterestDto): Promise<{
        ok: boolean;
    }>;
}
