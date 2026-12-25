import { HostMessagesService } from './host-messages.service';
import { CheckInGuideDto, CreateTemplateDto, UpdateTemplateDto } from './dto/host-messages.dto';
import { TemplateKind } from './schemas/host-message.schema';
export declare class HostMessagesController {
    private readonly service;
    constructor(service: HostMessagesService);
    list(req: any, kind?: TemplateKind): Promise<any>;
    create(req: any, dto: CreateTemplateDto): Promise<any>;
    update(req: any, id: string, dto: UpdateTemplateDto): Promise<any>;
    remove(req: any, id: string): Promise<{
        deleted: boolean;
    }>;
    quickReplies(req: any, guestId?: string, propertyId?: string): Promise<any>;
    getGuide(req: any, propertyId: string): Promise<any>;
    putGuide(req: any, propertyId: string, dto: CheckInGuideDto): Promise<any>;
    addPhoto(req: any, propertyId: string, caption?: string): Promise<any>;
    removePhoto(req: any, propertyId: string, publicId: string): Promise<any>;
    guideForBooking(req: any, bookingId: string): Promise<{
        reason: string;
        available: boolean;
        hasGuide: boolean;
        availableFrom: Date;
        listing: {
            title: any;
        };
        checkInTime: any;
        checkOutTime: any;
    } | {
        address: string;
        latitude: any;
        longitude: any;
        checkInMethod: any;
        guide: any;
        available: boolean;
        hasGuide: boolean;
        availableFrom: Date;
        listing: {
            title: any;
        };
        checkInTime: any;
        checkOutTime: any;
    }>;
    messages(req: any, bookingId: string): Promise<any>;
}
