import { Model } from 'mongoose';
import { SplitPayment, SplitPaymentDocument, SplitPaymentStatus } from './schemas/split-payment.schema';
import { CreateSplitPaymentDto, RecordTenantPaymentDto, SplitRentCalculatorDto } from './dto/split-payment.dto';
import { UserDocument } from '../users/schemas/user.schema';
import { DigitalLeaseDocument } from '../digital-lease/schemas/digital-lease.schema';
import { NotificationsService } from '../notifications/notifications.service';
export declare const RENT_PLATFORM_FEE_RATE = 0.1;
export declare function rentSplit(amount: number): {
    fee: number;
    landlordShare: number;
};
export declare class SplitPaymentsService {
    private splitPaymentModel;
    private userModel;
    private notificationsService;
    private leaseModel;
    private readonly logger;
    constructor(splitPaymentModel: Model<SplitPaymentDocument>, userModel: Model<UserDocument>, notificationsService: NotificationsService, leaseModel: Model<DigitalLeaseDocument>);
    calculateSplit(dto: SplitRentCalculatorDto): {
        totalRent: number;
        numberOfTenants: number;
        shares: Array<{
            tenantIndex: number;
            amount: number;
            percentage: number;
        }>;
        remainder: number;
    };
    createCycleFor(userId: string, dto: CreateSplitPaymentDto): Promise<SplitPayment>;
    createCycle(landlordUserId: string, dto: CreateSplitPaymentDto): Promise<SplitPayment>;
    findById(cycleId: string): Promise<SplitPayment>;
    findByIdFor(cycleId: string, userId: string, isAdmin: boolean): Promise<SplitPayment>;
    findByLease(leaseId: string, landlordUserId?: string): Promise<SplitPayment[]>;
    findMyPayments(tenantUserId: string): Promise<SplitPayment[]>;
    findByLandlord(landlordUserId: string, status?: SplitPaymentStatus): Promise<SplitPayment[]>;
    recordPayment(cycleId: string, dto: RecordTenantPaymentDto, requestingUserId: string): Promise<SplitPayment>;
    payableShare(cycleId: string, tenantUserId: string): Promise<{
        amount: number;
        label: string;
        leaseId: string;
    }>;
    markSharePaidFromCheckout(cycleId: string, tenantUserId: string, info: {
        amount: number;
        checkoutPaymentId: string;
        method?: string;
        providerReference?: string;
        paidAt?: Date;
    }): Promise<'activated' | 'already_done' | 'not_possible'>;
    private notifyIfComplete;
    assertCanRequest(cycleId: string, tenantUserId: string, requesterId: string, isAdmin: boolean): Promise<void>;
    tellTenantRequested(cycleId: string, tenantUserId: string, amount: number): Promise<void>;
    landlordOf(cycleId: string): Promise<string | null>;
    markOverdueShares(): Promise<void>;
    private deriveCycleStatus;
    private notifyTenantsOfNewCycle;
}
