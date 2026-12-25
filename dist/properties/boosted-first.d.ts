import type { Model } from 'mongoose';
export declare function boostedFirst(listings: Model<any>, query: any, at: {
    sort: any;
    skip: number;
    limit: number;
}, read: (query: any, skip: number, limit: number) => Promise<any[]>): Promise<any[]>;
export declare const usualOrder: (sortBy?: string, sortOrder?: string) => boolean;
