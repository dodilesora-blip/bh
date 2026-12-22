import { BedType, RoomType } from './schemas/room.schema';
export interface LegacyRoom {
    name: string;
    roomType: RoomType;
    bedType: BedType;
    price?: number;
    maxGuests: number;
    quantity: number;
}
export declare function parseLegacyRooms(keywords: unknown): LegacyRoom[];
