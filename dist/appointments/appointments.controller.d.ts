import { ViewingsService } from './viewings.service';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { ScheduleTourDto } from './dto/schedule-tour.dto';
import { FastifyRequest } from 'fastify';
import { User } from '../users/schemas/user.schema';
declare class RescheduleViewingDto {
    startsAt: string;
    reason?: string;
}
declare class CancelViewingDto {
    reason?: string;
}
export declare class AppointmentsController {
    private readonly appointmentsService;
    private readonly viewings;
    constructor(appointmentsService: AppointmentsService, viewings: ViewingsService);
    create(dto: CreateAppointmentDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment>;
    scheduleTour(dto: ScheduleTourDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment>;
    getStats(req: FastifyRequest & {
        user: User;
    }): Promise<any>;
    mine(req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment[]>;
    confirm(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/appointment.schema").AppointmentDocument, {}, {}> & import("./schemas/appointment.schema").Appointment & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    reschedule(id: string, dto: RescheduleViewingDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/appointment.schema").AppointmentDocument, {}, {}> & import("./schemas/appointment.schema").Appointment & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    cancel(id: string, dto: CancelViewingDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/appointment.schema").AppointmentDocument, {}, {}> & import("./schemas/appointment.schema").Appointment & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    complete(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/appointment.schema").AppointmentDocument, {}, {}> & import("./schemas/appointment.schema").Appointment & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    noShow(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("mongoose").Document<unknown, {}, import("./schemas/appointment.schema").AppointmentDocument, {}, {}> & import("./schemas/appointment.schema").Appointment & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    getMyTours(req: FastifyRequest & {
        user: User;
    }, limit?: string): Promise<import("./schemas/appointment.schema").Appointment[]>;
    findAll(req: FastifyRequest & {
        user: User;
    }, query: any): Promise<{
        appointments: import("./schemas/appointment.schema").Appointment[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    findOne(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment>;
    update(id: string, dto: UpdateAppointmentDto, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment>;
    addNote(id: string, content: string, req: FastifyRequest & {
        user: User;
    }): Promise<import("./schemas/appointment.schema").Appointment>;
    remove(id: string, req: FastifyRequest & {
        user: User;
    }): Promise<any>;
}
export {};
