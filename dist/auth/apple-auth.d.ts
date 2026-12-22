import { ConfigService } from '@nestjs/config';
export interface AppleIdentity {
    appleId: string;
    email?: string;
    emailVerified: boolean;
}
export declare class AppleAuth {
    private readonly config;
    private readonly logger;
    private keys;
    constructor(config: ConfigService);
    private get bundleId();
    private fetchKeys;
    private publicKey;
    verify(identityToken: string, nonce: string): Promise<AppleIdentity>;
    private clientSecret;
    private post;
    refreshTokenFor(authorizationCode?: string): Promise<string | null>;
    revoke(refreshToken: string): Promise<boolean>;
}
