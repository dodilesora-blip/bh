import { Model } from 'mongoose';
import { TransactionDocument } from "../payments/schemas/transaction.schema";
import { PaymentsService } from "../payments/services/payments.service";
export declare class PaymentsScheduler {
    private transactionModel;
    private readonly paymentsService;
    private readonly logger;
    constructor(transactionModel: Model<TransactionDocument>, paymentsService: PaymentsService);
    reconcilePendingTransactions(): Promise<void>;
}
