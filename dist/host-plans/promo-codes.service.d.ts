import { Document, Model, Types } from 'mongoose';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { HostPlansService } from './host-plans.service';
export declare class PromoCode {
    hostId: Types.ObjectId;
    code: string;
    percentOff: number;
    propertyIds: Types.ObjectId[];
    minNights: number;
    startsAt?: Date;
    endsAt?: Date;
    maxUses?: number;
    uses: number;
    isActive: boolean;
}
export type PromoCodeDocument = PromoCode & Document;
export declare const PromoCodeSchema: import("mongoose").Schema<PromoCode, Model<PromoCode, any, any, any, Document<unknown, any, PromoCode, any, {}> & PromoCode & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, PromoCode, Document<unknown, {}, import("mongoose").FlatRecord<PromoCode>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<PromoCode> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export interface PromoInput {
    code?: string;
    percentOff?: number;
    propertyIds?: string[];
    minNights?: number;
    startsAt?: string | null;
    endsAt?: string | null;
    maxUses?: number | null;
    isActive?: boolean;
}
export declare class PromoCodesService {
    private readonly codes;
    private readonly properties;
    private readonly plans;
    constructor(codes: Model<PromoCodeDocument>, properties: Model<PropertyDocument>, plans: HostPlansService);
    private view;
    mine(hostId: string): Promise<{
        canCreate: boolean;
        codes: {
            id: string;
            code: any;
            percentOff: any;
            propertyIds: any;
            minNights: any;
            startsAt: any;
            endsAt: any;
            maxUses: any;
            uses: any;
            isActive: boolean;
            createdAt: any;
        }[];
    }>;
    private checkInput;
    create(hostId: string, dto: PromoInput): Promise<{
        id: string;
        code: any;
        percentOff: any;
        propertyIds: any;
        minNights: any;
        startsAt: any;
        endsAt: any;
        maxUses: any;
        uses: any;
        isActive: boolean;
        createdAt: any;
    }>;
    update(hostId: string, id: string, dto: PromoInput): Promise<{
        id: string;
        code: any;
        percentOff: any;
        propertyIds: any;
        minNights: any;
        startsAt: any;
        endsAt: any;
        maxUses: any;
        uses: any;
        isActive: boolean;
        createdAt: any;
    }>;
    remove(hostId: string, id: string): Promise<void>;
    check(rawCode: string, propertyId: string, nights: number, at?: Date): Promise<{
        code: any;
        percentOff: any;
        id: string;
        minNights: any;
    }>;
    use(rawCode: string, propertyId: string, nights: number): Promise<{
        code: any;
        percentOff: any;
        id: string;
        minNights: any;
    }>;
    giveBack(code: string | undefined): Promise<void>;
}
