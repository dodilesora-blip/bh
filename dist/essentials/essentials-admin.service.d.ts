import { Model } from 'mongoose';
import { AdminOrdersQueryDto, AdminShopsQueryDto, InviteShopDto, ItemTypeDto, MarketDto, ResolveDisputeDto, SendPayoutDto, TemplateDto } from './dto/essentials.dto';
import { EssentialsService } from './essentials.service';
import { EssPayoutDocument } from './schemas/essentials.schema';
export declare class EssentialsAdminService {
    private readonly ess;
    private readonly payouts;
    constructor(ess: EssentialsService, payouts: Model<EssPayoutDocument>);
    overview(): Promise<{
        pendingShops: number;
        approvedShops: number;
        openDisputes: number;
        lateOrders: number;
        readyPayouts: number;
        failedRefunds: number;
    }>;
    shops(q: AdminShopsQueryDto): Promise<any[]>;
    private shopOr404;
    setStatus(id: string, action: 'approve' | 'reject' | 'suspend' | 'reinstate', reason?: string): Promise<{
        ok: boolean;
        status: "approved" | "rejected" | "suspended";
    }>;
    invite(dto: InviteShopDto): Promise<{
        _id: string;
        inviteCode: string;
    }>;
    catalogue(): Promise<{
        market: import("./schemas/essentials.schema").EssMarket;
        templates: any[];
        itemTypes: any[];
    }>;
    updateMarket(dto: MarketDto): Promise<import("./schemas/essentials.schema").EssMarket>;
    saveTemplate(id: string | null, dto: TemplateDto): Promise<{
        _id: string;
    }>;
    saveItemType(key: string | null, dto: ItemTypeDto): Promise<{
        key: string;
    }>;
    private lateFilter;
    orders(q: AdminOrdersQueryDto): Promise<any[]>;
    resolveDispute(partId: string, dto: ResolveDisputeDto): Promise<{
        ok: boolean;
        refunded: number;
    }>;
    markRefunded(partId: string): Promise<{
        ok: boolean;
    }>;
    retryRefund(partId: string): Promise<{
        ok: boolean;
    }>;
    private readyByShop;
    payoutsView(): Promise<{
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
    sendPayout(adminId: string, dto: SendPayoutDto): Promise<{
        _id: string;
        net: number;
        count: number;
    }>;
    insights(): Promise<{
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
}
