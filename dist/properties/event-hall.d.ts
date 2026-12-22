export declare const HALL_KINDS: readonly ["party_hall", "reception_hall", "outdoor", "conference"];
export type HallKind = (typeof HALL_KINDS)[number];
export declare const HALL_SETTINGS: readonly ["indoor", "outdoor", "both"];
export type HallSetting = (typeof HALL_SETTINGS)[number];
export declare const HALL_SLOTS: readonly ["full_day", "day", "evening"];
export type HallSlot = (typeof HALL_SLOTS)[number];
export declare const HALL_EVENT_TYPES: readonly ["wedding", "dowry", "birthday", "baptism", "meeting", "wake", "concert", "party", "other"];
export declare const HALL_EQUIPMENT: readonly ["sound", "lighting", "ac", "generator", "kitchen", "stage", "toilets", "security", "cleaning", "decoration", "projector", "wifi", "dressing_room", "parking"];
export interface HallSlotPrice {
    enabled: boolean;
    price: number;
    start?: string;
    end?: string;
}
export interface HallExtra {
    name: string;
    price: number;
}
export interface EventHallDetails {
    kind: HallKind;
    seated: number;
    standing?: number;
    area?: number;
    setting: HallSetting;
    parkingSpots?: number;
    eventTypes: string[];
    otherEvents?: string;
    equipment: string[];
    chairs?: number;
    tables?: number;
    slots: Record<HallSlot, HallSlotPrice>;
    weekendExtraPercent?: number;
    caution: number;
    extras: HallExtra[];
    musicAllowed: boolean;
    endTime?: string;
    alcoholAllowed: boolean;
    outsideCateringAllowed: boolean;
    setupHours?: number;
    minNoticeDays?: number;
}
export declare function cleanEventHall(raw: any): EventHallDetails;
export declare function hallFromPrice(hall: EventHallDetails): number;
