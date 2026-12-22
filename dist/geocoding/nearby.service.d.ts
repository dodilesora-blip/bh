import { ConfigService } from '@nestjs/config';
export type NearbyCategory = 'church' | 'mosque' | 'hospital' | 'pharmacy' | 'restaurant' | 'school' | 'market' | 'bank' | 'fuel' | 'transport';
export interface NearbyPlace {
    category: NearbyCategory;
    name: string | null;
    distance: number;
    lat: number;
    lon: number;
}
export declare const NEARBY_RADIUS = 2000;
export declare function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number;
export declare function pickNearby(elements: any[], lat: number, lon: number): NearbyPlace[];
export declare class NearbyService {
    private readonly logger;
    private readonly userAgent;
    private queue;
    private readonly cache;
    constructor(config: ConfigService);
    around(lat: number, lon: number): Promise<NearbyPlace[]>;
}
