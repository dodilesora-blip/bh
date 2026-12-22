import { CoHostsService } from './co-hosts.service';
declare class InviteCoHostDto {
    propertyId: string;
    contact: string;
}
export declare class CoHostsController {
    private readonly coHosts;
    constructor(coHosts: CoHostsService);
    invite(dto: InviteCoHostDto, req: any): Promise<import("./schemas/co-host.schema").CoHost>;
    mine(req: any): Promise<{
        _id: string;
        status: any;
        property: any;
    }[]>;
    forProperty(propertyId: string, req: any): Promise<{
        _id: string;
        status: any;
        contact: any;
        name: any;
        profilePicture: any;
    }[]>;
    accept(id: string, req: any): Promise<void>;
    decline(id: string, req: any): Promise<void>;
    remove(id: string, req: any): Promise<void>;
}
export {};
