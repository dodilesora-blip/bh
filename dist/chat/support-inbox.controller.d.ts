import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { GetMessagesQueryDto } from './dto/chat.dto';
declare class SupportReplyDto {
    content: string;
}
export declare class SupportInboxController {
    private readonly chat;
    private readonly gateway;
    constructor(chat: ChatService, gateway: ChatGateway);
    private supportId;
    list(page?: string): Promise<{
        conversations: any[];
        total: number;
        page: number;
        totalPages: number;
    }>;
    messages(conversationId: string, query: GetMessagesQueryDto): Promise<any>;
    reply(conversationId: string, dto: SupportReplyDto, req: any): Promise<{
        message: import("./schemas/message.schema").Message;
        answeredBy: string;
    }>;
}
export {};
