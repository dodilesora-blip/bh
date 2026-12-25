import { Model } from 'mongoose';
import { AdminOrdersQueryDto, AdminShopsQueryDto, InviteShopDto, ItemTypeDto, MarketDto, ResolveDisputeDto, SendPayoutDto, TemplateDto } from './dto/essentials.dto';
import { EssentialsService } from './essentials.service';
import { EssPayoutDocument } from './schemas/essentials.schema';
export declare class EssentialsAdminService {
    private readonly ess;
    private readonly payouts;
    constructor(ess: EssentialsService, payouts: Model<EssPayoutDocument>);
    overview(): Promise<{
        pendingShops: any;
        approvedShops: any;
        openDisputes: any;
        lateOrders: any;
        readyPayouts: any;
        failedRefunds: any;
    }>;
    shops(q: AdminShopsQueryDto): Promise<any>;
    private shopOr404;
    setStatus(id: string, action: 'approve' | 'reject' | 'suspend' | 'reinstate', reason?: string): Promise<{
        ok: boolean;
        status: any;
    }>;
    invite(dto: InviteShopDto): Promise<{
        _id: string;
        inviteCode: string;
    }>;
    catalogue(): Promise<{
        market: any;
        templates: any;
        itemTypes: any;
    }>;
    updateMarket(dto: MarketDto): Promise<import("./schemas/essentials.schema").EssMarket>;
    saveTemplate(id: string | null, dto: TemplateDto): Promise<{
        _id: string;
    }>;
    saveItemType(key: string | null, dto: ItemTypeDto): Promise<{
        key: string;
    }>;
    private lateFilter;
    orders(q: AdminOrdersQueryDto): Promise<any>;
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
        ready: any;
        history: any;
    }>;
    sendPayout(adminId: string, dto: SendPayoutDto): Promise<{
        _id: string;
        net: any;
        count: any;
    }>;
    insights(): Promise<{
        last30: {
            orders: any;
            sales: any;
            revenue: any;
        };
        byCity: any;
        top: any;
        demand: any;
    }>;
}
