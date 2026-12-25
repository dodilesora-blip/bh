import { WalletService } from '../services/wallet.service';
import { HostPayoutsService } from '../services/host-payouts.service';
import { WithdrawFundsDto } from '../dto/payment.dto';
declare class CreditDebitDto {
    amount: number;
    description: string;
    reference?: string;
    userId?: string;
}
declare class BankDetailsDto {
    accountName: string;
    accountNumber: string;
    bankName: string;
    bankCode: string;
}
declare class MobileMoneyDto {
    phoneNumber: string;
    provider: 'MTN' | 'ORANGE';
}
declare class AutoWithdrawDto {
    threshold: number;
    enabled?: boolean;
}
export declare class WalletController {
    private readonly walletService;
    private readonly hostPayouts;
    constructor(walletService: WalletService, hostPayouts: HostPayoutsService);
    getHeldPayouts(req: any): Promise<any>;
    getWallet(req: any): Promise<any>;
    creditWallet(dto: CreditDebitDto, req: any): Promise<any>;
    debitWallet(dto: CreditDebitDto, req: any): Promise<any>;
    requestWithdrawal(dto: WithdrawFundsDto, req: any): Promise<any>;
    updateBankAccount(dto: BankDetailsDto, req: any): Promise<any>;
    updateMobileMoneyAccount(dto: MobileMoneyDto, req: any): Promise<any>;
    enableAutoWithdrawal(dto: AutoWithdrawDto, req: any): Promise<any>;
    getTransactions(req: any, limit?: string, from?: string, to?: string): Promise<import("../schemas/wallet.schema").WalletTransaction[]>;
    getWalletStats(req: any): Promise<any>;
}
export {};
