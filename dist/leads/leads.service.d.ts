import { Model } from 'mongoose';
import { Lead, LeadDocument } from './schemas/lead.schema';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
export interface LeadActor {
    _id: any;
    role?: string;
}
export declare class LeadsService {
    private leadModel;
    constructor(leadModel: Model<LeadDocument>);
    private scope;
    private byId;
    create(createLeadDto: CreateLeadDto, actor: LeadActor): Promise<Lead>;
    findAll(actor: LeadActor): Promise<Lead[]>;
    findOne(id: string, actor: LeadActor): Promise<Lead>;
    update(id: string, updateData: UpdateLeadDto, actor: LeadActor): Promise<Lead>;
    remove(id: string, actor: LeadActor): Promise<any>;
    addNote(id: string, content: string, actor: LeadActor): Promise<Lead>;
    getStats(actor: LeadActor): Promise<any>;
}
