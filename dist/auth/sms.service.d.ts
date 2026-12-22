import { ConfigService } from '@nestjs/config';
export declare class SmsService {
    private configService;
    private readonly logger;
    constructor(configService: ConfigService);
    isAvailable(): boolean;
    generateVerificationCode(): string;
    sendVerificationCode(phoneNumber: string, _code: string): Promise<boolean>;
    isValidPhoneNumber(phoneNumber: string): boolean;
    formatPhoneNumber(phoneNumber: string): string;
}
