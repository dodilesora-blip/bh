import { InitiateTenantChargeDto } from '../split-payments/dto/split-payment.dto';
import { SplitPaymentsService } from '../split-payments/split-payments.service';
import { CheckoutService } from './checkout.service';
export declare class RentRequestController {
    private readonly checkout;
    private readonly rent;
    constructor(checkout: CheckoutService, rent: SplitPaymentsService);
    request(cycleId: string, req: any, dto: InitiateTenantChargeDto): Promise<{
        message: string;
        reference: string;
        amount: number;
        expiresAt: string;
    }>;
}
