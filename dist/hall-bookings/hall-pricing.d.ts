import type { EventHallDetails, HallSlot } from '../properties/event-hall';
export declare const DEPOSIT_SHARE = 0.3;
export interface HallPrice {
    slot: number;
    weekendExtra: number;
    extrasTotal: number;
    total: number;
    deposit: number;
    balance: number;
    caution: number;
}
export declare function weekdayOf(date: string): number;
export declare const isWeekend: (date: string) => boolean;
export declare function priceHall(hall: EventHallDetails, date: string, slot: HallSlot, extraNames?: string[]): {
    price: HallPrice;
    extras: {
        name: string;
        price: number;
    }[];
    unknownExtras: string[];
};
export declare function slotsClash(a: HallSlot, b: HallSlot): boolean;
export declare function todayInCameroon(now?: Date): string;
export declare function addDays(date: string, n: number): string;
