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
        pendingShops: any;
        approvedShops: any;
        openDisputes: any;
        lateOrders: any;
        readyPayouts: any;
        failedRefunds: any;
    }>;
    adminShops(q: AdminShopsQueryDto): Promise<any>;
    adminInvite(dto: InviteShopDto): Promise<{
        _id: string;
        inviteCode: string;
    }>;
    adminShopStatus(id: string, action: string, dto: ReasonDto): Promise<{
        ok: boolean;
        status: any;
    }>;
    adminCatalogue(): Promise<{
        market: any;
        templates: any;
        itemTypes: any;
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
    adminOrders(q: AdminOrdersQueryDto): Promise<any>;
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
        ready: any;
        history: any;
    }>;
    adminSendPayout(req: any, dto: SendPayoutDto): Promise<{
        _id: string;
        net: any;
        count: any;
    }>;
    adminInsights(): Promise<{
        last30: {
            orders: any;
            sales: any;
            revenue: any;
        };
        byCity: any;
        top: any;
        demand: any;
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
    partnerTemplates(req: any): Promise<any>;
    putKitOffer(req: any, templateId: string, dto: KitOfferDto): Promise<any>;
    removeKitOffer(req: any, templateId: string): Promise<any>;
    partnerItemTypes(): Promise<any>;
    partnerItems(req: any): Promise<any>;
    createItem(req: any, dto: ItemOfferDto): Promise<any>;
    updateItem(req: any, id: string, dto: ItemOfferDto): Promise<any>;
    deleteItem(req: any, id: string): Promise<any>;
    partnerOrders(req: any, tab?: string): Promise<{
        counts: {
            new: any;
            active: any;
        };
        orders: any;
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
        payoutMethod: any;
        payouts: any;
    }>;
    home(req: any, q: CityQueryDto): Promise<{
        city: string;
        currency: any;
        serviceFee: any;
        cities: {
            name: string;
            live: boolean;
        }[];
        shopCount: any;
        kits: any;
        categories: {
            key: string;
            count: number;
        }[];
        popular: any;
        popularItems: any;
        activeOrder: {
            _id: string;
            number: any;
            status: any;
            shopName: any;
            iconKey: any;
            code: string | undefined;
        } | null;
        cartCount: any;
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
        offers: any;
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
        otherShops: any;
        addOns: any;
    }>;
    items(q: ItemsQueryDto): Promise<{
        city: string;
        items: any;
    }>;
    itemOffer(id: string, q: CityQueryDto): Promise<{
        description: any;
        photos: any;
        options: any;
        warrantyDays: any;
        assembly: boolean;
        available: any;
        others: any;
        lowest: any;
        together: any;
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
        items: any;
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
        kits: any;
        items: any;
        reviews: any;
    }>;
    cart(req: any): Promise<{
        city: string;
        currency: string;
        groups: any;
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: import("./essentials.service").Problem;
        }[];
        count: number;
        subtotal: any;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    putCart(req: any, dto: PutCartDto): Promise<{
        city: string;
        currency: string;
        groups: any;
        orphans: {
            index: number;
            kind: "kit" | "item";
            offerId: string;
            qty: number;
            ok: boolean;
            problem: import("./essentials.service").Problem;
        }[];
        count: number;
        subtotal: any;
        deliveryFees: any;
        serviceFee: number;
        total: any;
        canOrder: boolean;
    }>;
    createOrder(req: any, dto: CreateOrderDto): Promise<{
        _id: string;
        number: any;
        total: any;
        currency: any;
        expiresAt: any;
    }>;
    myOrders(req: any): Promise<any>;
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
