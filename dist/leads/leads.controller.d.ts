import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
export declare class LeadsController {
    private readonly leadsService;
    constructor(leadsService: LeadsService);
    create(createLeadDto: CreateLeadDto, req: any): Promise<import("./schemas/lead.schema").Lead>;
    getStats(req: any): Promise<any>;
    findAll(req: any): Promise<import("./schemas/lead.schema").Lead[]>;
    findOne(id: string, req: any): Promise<import("./schemas/lead.schema").Lead>;
    update(id: string, updateLeadDto: UpdateLeadDto, req: any): Promise<import("./schemas/lead.schema").Lead>;
    addNote(id: string, content: string, req: any): Promise<import("./schemas/lead.schema").Lead>;
    remove(id: string, req: any): Promise<any>;
}
