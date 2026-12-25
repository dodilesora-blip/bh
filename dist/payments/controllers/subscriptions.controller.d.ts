import { SubscriptionsService } from '../services/subscriptions.service';
import { PaymentsService } from '../services/payments.service';
import { CreateSubscriptionDto, CancelSubscriptionDto } from '../dto/payment.dto';
export declare class SubscriptionsController {
    private readonly subscriptionsService;
    private readonly paymentsService;
    private readonly logger;
    constructor(subscriptionsService: SubscriptionsService, paymentsService: PaymentsService);
    getPlans(): Promise<import("../schemas/subscription-plan.schema").SubscriptionPlanModel[]>;
    getMySubscription(req: any): Promise<{
        message: string;
        subscription: null;
        plan: string;
    } | {
        subscription: any;
        message?: undefined;
        plan?: undefined;
    }>;
    subscribe(createSubscriptionDto: CreateSubscriptionDto, req: any): Promise<{
        message: string;
        transaction: any;
        paymentLink: string;
        plan: {
            name: string;
            price: number;
            billingCycle: import("../schemas/transaction.schema").BillingCycle;
        };
    }>;
    activateSubscription(transactionId: string, req: any): Promise<{
        message: string;
        status: import("../schemas/transaction.schema").TransactionStatus.PENDING | import("../schemas/transaction.schema").TransactionStatus.FAILED | import("../schemas/transaction.schema").TransactionStatus.CANCELLED | import("../schemas/transaction.schema").TransactionStatus.REFUNDED;
        subscription?: undefined;
    } | {
        message: string;
        subscription: any;
        status?: undefined;
    }>;
    cancelSubscription(cancelDto: CancelSubscriptionDto, req: any): Promise<{
        message: string;
        subscription: any;
        endsAt: any;
    }>;
    getUsage(req: any): Promise<{
        subscription: {
            plan: any;
            status: any;
            endDate: any;
        };
        usage: {
            listings: {
                used: any;
                limit: any;
                remaining: string | number;
            };
            boosts: {
                used: any;
                limit: any;
                remaining: string | number;
            };
        };
    } | {
        message: string;
        usage: null;
    }>;
    checkLimit(resourceType: 'listings' | 'boosts', req: any): Promise<{
        canUse: boolean;
        remaining: number;
        limit: number;
    }>;
}
