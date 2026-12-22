import { WalletService } from '../services/wallet.service';
declare class MarkSentDto {
    providerReference?: string;
    note?: string;
}
declare class GiveBackDto {
    reason?: string;
}
export declare class AdminWithdrawalsController {
    private readonly wallet;
    constructor(wallet: WalletService);
    list(status?: string): Promise<{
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
    markSent(id: string, dto: MarkSentDto, req: any): Promise<{
        id: string;
        status: import("../schemas/transaction.schema").TransactionStatus;
    }>;
    giveBack(id: string, dto: GiveBackDto, req: any): Promise<{
        id: string;
        status: import("../schemas/transaction.schema").TransactionStatus;
    }>;
}
export {};
