import { ConfigService } from '@nestjs/config';
import { HostPlansService } from './host-plans.service';
export interface ListingDetails {
    lang?: 'en' | 'fr';
    type?: string;
    listingType?: string;
    city?: string;
    neighborhood?: string;
    bedrooms?: number;
    bathrooms?: number;
    maxGuests?: number;
    area?: number;
    amenities?: string[];
    notes?: string;
    currentTitle?: string;
    currentDescription?: string;
    maxChars?: number;
}
export declare class ListingWriterService {
    private readonly plans;
    private readonly logger;
    private readonly client;
    private readonly model;
    constructor(config: ConfigService, plans: HostPlansService);
    get enabled(): boolean;
    write(userId: string, d: ListingDetails): Promise<{
        title: string;
        description: string;
        remaining: number;
    }>;
    private ask;
}
