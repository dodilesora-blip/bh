export declare const FLEX_DAY_OPTIONS: number[];
export interface StayWindow {
    checkIn: Date;
    checkOut: Date;
}
export declare function parseFlexDays(raw: unknown): number;
export declare function stayWindows(checkIn: Date, checkOut: Date, flexDays: number, now?: Date): StayWindow[];
type Range = {
    from: Date | string;
    to: Date | string;
};
export declare function firstOpenWindow(windows: StayWindow[], bookings: {
    checkIn: Date | string;
    checkOut: Date | string;
}[], blocks: Range[]): StayWindow | null;
export declare function bookedIdsPerWindow<T>(windows: StayWindow[], bookings: {
    propertyId: T;
    checkIn: Date | string;
    checkOut: Date | string;
}[]): T[][];
export {};
