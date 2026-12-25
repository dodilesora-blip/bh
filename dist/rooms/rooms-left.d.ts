export interface RoomBlock {
    from: Date | string;
    to: Date | string;
    units?: number | null;
}
export interface RoomStay {
    checkIn: Date | string;
    checkOut: Date | string;
}
export declare function roomCapacity(room: any): number;
export declare const closesAll: (block: RoomBlock, capacity: number) => boolean;
export declare function roomsTaken(blocks: RoomBlock[], stays: RoomStay[], capacity: number, from: Date, to: Date): Map<string, number>;
export declare function leftByNight(taken: Map<string, number>, capacity: number): Record<string, number>;
