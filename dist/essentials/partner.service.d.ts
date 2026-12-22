import { Model } from 'mongoose';
import { ApplyShopDto, ItemOfferDto, KitOfferDto, PartActionDto, UpdateShopDto } from './dto/essentials.dto';
import { EssentialsService } from './essentials.service';
import { EssPayoutDocument } from './schemas/essentials.schema';
export declare class PartnerService {
    private readonly ess;
    private readonly payouts;
    constructor(ess: EssentialsService, payouts: Model<EssPayoutDocument>);
    private myShop;
    private approvedShop;
    private ownView;
    getShop(userId: string): Promise<{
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
    private fields;
    private uniqueSlug;
    apply(userId: string, dto: ApplyShopDto): Promise<{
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
    updateShop(userId: string, dto: UpdateShopDto): Promise<{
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
    templates(userId: string): Promise<{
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
    putKitOffer(userId: string, templateId: string, dto: KitOfferDto): Promise<{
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
    removeKitOffer(userId: string, templateId: string): Promise<{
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
    itemTypes(): Promise<{
        key: any;
        name: any;
        category: any;
        icon: any;
        size: any;
        electrical: any;
    }[]>;
    myItems(userId: string): Promise<any[]>;
    createItem(userId: string, dto: ItemOfferDto): Promise<any[]>;
    private itemFields;
    updateItem(userId: string, id: string, dto: ItemOfferDto): Promise<any[]>;
    deleteItem(userId: string, id: string): Promise<any[]>;
    private partView;
    orders(userId: string, tab?: 'new' | 'active' | 'done'): Promise<{
        counts: {
            new: any;
            active: any;
        };
        orders: any[];
    }>;
    act(userId: string, partId: string, action: 'accept' | 'decline' | 'packed' | 'out' | 'delivered', dto: PartActionDto): Promise<{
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
    money(userId: string): Promise<{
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
}
