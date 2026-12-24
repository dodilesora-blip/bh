import { Model, Types } from 'mongoose';
import { WalletDocument, WalletTransaction } from '../schemas/wallet.schema';
import { CamerPayService } from '../services/camerpay.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { TransactionDocument } from '../schemas/transaction.schema';
export declare class WalletService {
    private walletModel;
    private transactionModel;
    private camerPayService;
    private notificationsService;
    private readonly logger;
    private readonly MIN_WITHDRAWAL;
    private readonly PAYOUT_METHOD_WAIT_MS;
    private readonly COMMISSION_RATES;
    constructor(walletModel: Model<WalletDocument>, transactionModel: Model<TransactionDocument>, camerPayService: CamerPayService, notificationsService: NotificationsService);
    getOrCreateWallet(userId: string): Promise<WalletDocument>;
    getWallet(userId: string): Promise<WalletDocument>;
    creditWallet(userId: string, amount: number, description: string, reference?: string, transactionId?: Types.ObjectId): Promise<WalletDocument>;
    debitWallet(userId: string, amount: number, description: string, reference?: string, opts?: {
        availableOnly?: boolean;
    }): Promise<WalletDocument>;
    holdFunds(userId: string, amount: number): Promise<void>;
    dropHeldFunds(userId: string, amount: number): Promise<void>;
    releaseHeldFunds(userId: string, amount: number, description: string, reference?: string): Promise<void>;
    creditOnce(userId: string, amount: number, description: string, reference: string): Promise<boolean>;
    addCommission(agentId: string, amount: number, propertyId: string, commissionType: 'sale' | 'rental' | 'referral'): Promise<WalletDocument>;
    private calculateCommission;
    requestWithdrawal(userId: string, amount: number, withdrawalMethod: 'mtn_momo' | 'orange_money' | 'bank_transfer', accountDetails: {
        phoneNumber?: string;
        accountNumber?: string;
        accountName?: string;
        bankCode?: string;
    }, opts?: {
        auto?: boolean;
    }): Promise<any>;
    private dispatchCamerPayPayout;
    adminListWithdrawals(status?: 'pending' | 'success' | 'failed', limit?: number): Promise<{
        id: string;
        reference: any;
        amount: any;
        currency: any;
        status: any;
        createdAt: any;
        completedAt: any;
        auto: boolean;
        host: {
            id: string;
            name: any;
            email: any;
            phoneNumber: any;
            photo: any;
            missing: boolean;
        };
        destination: {
            method: string;
            phoneNumber: any;
            accountNumber: any;
            accountName: any;
            bankName: any;
            saved: boolean;
        };
        manual: any;
    }[]>;
    adminMarkWithdrawalSent(transactionId: string, adminId: string, providerReference?: string, note?: string): Promise<{
        id: string;
        status: import("../schemas/transaction.schema").TransactionStatus;
    }>;
    adminRefundWithdrawal(transactionId: string, adminId: string, reason?: string): Promise<{
        id: string;
        status: import("../schemas/transaction.schema").TransactionStatus;
    }>;
    updateBankAccount(userId: string, bankDetails: {
        accountName: string;
        accountNumber: string;
        bankName: string;
        bankCode: string;
    }): Promise<WalletDocument>;
    updateMobileMoneyAccount(userId: string, mobileMoneyDetails: {
        phoneNumber: string;
        provider: 'MTN' | 'ORANGE';
    }): Promise<WalletDocument>;
    private tellPayoutMethodChanged;
    enableAutoWithdrawal(userId: string, threshold: number): Promise<WalletDocument>;
    disableAutoWithdrawal(userId: string): Promise<WalletDocument>;
    private savedPayoutOf;
    private savedPayoutFor;
    autoWithdrawIfDue(userId: string): Promise<boolean>;
    runAutoWithdrawals(): Promise<void>;
    getTransactions(userId: string, limit?: number, from?: Date, to?: Date): Promise<WalletTransaction[]>;
    getWalletStats(userId: string): Promise<any>;
}
