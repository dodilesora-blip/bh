import { RevenueAnalyticsService } from '../services/revenue-analytics.service';
export declare class RevenueAnalyticsController {
    private readonly revenueAnalyticsService;
    constructor(revenueAnalyticsService: RevenueAnalyticsService);
    getRevenueOverview(): Promise<import("../services/revenue-analytics.service").RevenueAnalytics>;
    getMonthlyRevenueChart(months: number): Promise<import("../services/revenue-analytics.service").MonthlyRevenue[]>;
    getSubscriptionAnalytics(): Promise<{
        activeSubscriptions: any;
        expiredSubscriptions: any;
        cancelledSubscriptions: any;
        subscriptionsByPlan: any;
        churnRate: number;
    }>;
    getBoostAnalytics(): Promise<{
        totalBoosts: any;
        activeBoosts: any;
        boostsByType: any;
        boostRevenue: any;
        totalImpressions: any;
        totalClicks: any;
        averageCTR: number;
    }>;
    getTopRevenueUsers(limit: number): Promise<any>;
    getAnalyticsSummary(): Promise<{
        revenue: {
            total: number;
            monthly: number;
            yearly: number;
            today: number;
            mrr: number;
            arr: number;
            growth: number;
        };
        transactions: {
            total: number;
            successful: number;
            failed: number;
            pending: number;
            conversionRate: number;
            averageValue: number;
        };
        subscriptions: {
            active: any;
            expired: any;
            cancelled: any;
            churnRate: number;
            byPlan: any;
        };
        boosts: {
            total: any;
            active: any;
            revenue: any;
            impressions: any;
            clicks: any;
            ctr: number;
            byType: any;
        };
        revenueBreakdown: {
            subscriptions: number;
            listingFees: number;
            boosts: number;
            commissions: number;
            digitalServices: number;
        };
        paymentMethods: {
            method: string;
            count: number;
            revenue: number;
            percentage: number;
        }[];
        metrics: {
            arpu: number;
            ltv: number;
        };
    }>;
}
