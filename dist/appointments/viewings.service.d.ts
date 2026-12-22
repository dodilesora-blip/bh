import { Model, Types } from 'mongoose';
import { Appointment, AppointmentDocument, AppointmentType } from './schemas/appointment.schema';
import { PropertyDocument } from '../properties/schemas/property.schema';
import { NotificationsService } from '../notifications/notifications.service';
export interface BookViewingInput {
    propertyId: string;
    startsAt?: string;
    viewingDate?: string;
    viewingTime?: string;
    tourType: AppointmentType;
    name: string;
    email?: string;
    phone?: string;
    message?: string;
}
type Actor = {
    _id: any;
    role?: string;
    name?: string;
};
export declare class ViewingsService {
    private readonly appointmentModel;
    private readonly propertyModel;
    private readonly notifications;
    private readonly logger;
    private remindersRunning;
    constructor(appointmentModel: Model<AppointmentDocument>, propertyModel: Model<PropertyDocument>, notifications: NotificationsService);
    book(input: BookViewingInput, user: Actor): Promise<Appointment>;
    mine(user: Actor): Promise<Appointment[]>;
    confirm(id: string, user: Actor): Promise<import("mongoose").Document<unknown, {}, AppointmentDocument, {}, {}> & Appointment & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
    reschedule(id: string, startsAt: string, user: Actor, reason?: string): Promise<import("mongoose").Document<unknown, {}, AppointmentDocument, {}, {}> & Appointment & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
    cancel(id: string, user: Actor, reason?: string): Promise<import("mongoose").Document<unknown, {}, AppointmentDocument, {}, {}> & Appointment & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
    finish(id: string, user: Actor, outcome: 'completed' | 'no-show'): Promise<import("mongoose").Document<unknown, {}, AppointmentDocument, {}, {}> & Appointment & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
    sendReminders(now?: number): Promise<number>;
    private remind;
    private startOf;
    private assertBookable;
    private assertAgentFree;
    private assertOpen;
    private load;
    when(date: Date | string, lang: 'en' | 'fr'): string;
    private tellClient;
    private tell;
}
export {};
