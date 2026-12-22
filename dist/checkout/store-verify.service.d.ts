import { ConfigService } from '@nestjs/config';
export type StorePlatform = 'ios' | 'android';
export interface VerifiedStorePurchase {
    platform: StorePlatform;
    reference: string;
    productId: string;
    accountToken?: string;
    environment?: string;
    price?: {
        amount: number;
        currency: string;
    };
}
export declare class StorePurchaseRejected extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export declare function accountTokenFor(userId: string): string;
export declare class StoreVerifyService {
    private readonly config;
    private readonly logger;
    private googleToken;
    constructor(config: ConfigService);
    isConfigured(platform: StorePlatform): boolean;
    verify(platform: StorePlatform, productId: string, proof: string): Promise<VerifiedStorePurchase>;
    consumeGoogle(productId: string, purchaseToken: string): Promise<void>;
    private appleJwt;
    private appleBundle;
    private verifyApple;
    private googlePackage;
    private googleAccessToken;
    private verifyGoogle;
}
