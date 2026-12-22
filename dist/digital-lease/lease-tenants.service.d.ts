import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
export interface TenantCandidate {
    _id: string;
    name: string;
    phone?: string;
    email?: string;
    via: 'inquiry' | 'viewing';
}
export declare class LeaseTenantsService {
    private readonly userModel;
    private readonly inquiryModel;
    private readonly appointmentModel;
    constructor(userModel: Model<UserDocument>, inquiryModel: Model<any>, appointmentModel: Model<any>);
    candidates(landlordId: string): Promise<TenantCandidate[]>;
    findByContact(landlordId: string, contact: string): Promise<{
        _id: string;
        name: string;
    }>;
}
