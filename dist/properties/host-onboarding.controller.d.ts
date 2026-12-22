import { HostOnboardingService } from './host-onboarding.service';
declare class FindOrCreateHostDto {
    phoneNumber: string;
    name?: string;
    email?: string;
    role?: 'host' | 'landlord';
}
export declare class HostOnboardingController {
    private readonly hostOnboarding;
    constructor(hostOnboarding: HostOnboardingService);
    findOrCreate(dto: FindOrCreateHostDto): Promise<import("./host-onboarding.service").HostForListing>;
    send(propertyId: string, req: any): Promise<{
        notified: boolean;
        emailed: boolean;
    }>;
    awaiting(): Promise<any[]>;
}
export {};
