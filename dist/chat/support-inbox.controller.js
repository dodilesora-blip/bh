"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportInboxController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt.auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const team_areas_1 = require("../auth/team-areas");
const user_schema_1 = require("../users/schemas/user.schema");
const chat_service_1 = require("./chat.service");
const chat_gateway_1 = require("./chat.gateway");
const chat_dto_1 = require("./dto/chat.dto");
const message_schema_1 = require("./schemas/message.schema");
class SupportReplyDto {
    content;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 4000),
    __metadata("design:type", String)
], SupportReplyDto.prototype, "content", void 0);
let SupportInboxController = class SupportInboxController {
    chat;
    gateway;
    constructor(chat, gateway) {
        this.chat = chat;
        this.gateway = gateway;
    }
    async supportId() {
        const id = await this.chat.supportAccount();
        if (!id)
            throw new common_1.NotFoundException('Support chat is not set up');
        return id;
    }
    async list(page) {
        const id = await this.supportId();
        return this.chat.getConversations(id, {
            page: Math.max(1, Number(page) || 1),
            limit: 30,
            onlySupport: true,
        });
    }
    async messages(conversationId, query) {
        const id = await this.supportId();
        await this.chat.assertSupportConversation(conversationId);
        const page = await this.chat.getMessages(conversationId, id, query);
        await this.chat.clearUnread(conversationId, id);
        return { supportId: id, ...page };
    }
    async reply(conversationId, dto, req) {
        const id = await this.supportId();
        await this.chat.assertSupportConversation(conversationId);
        const message = await this.chat.sendMessage(id, {
            conversationId,
            content: dto.content.trim(),
            type: message_schema_1.MessageType.TEXT,
        });
        await this.gateway.announce(conversationId, message, id);
        await this.chat.clearUnread(conversationId, id);
        return { message, answeredBy: String(req.user?.userId ?? '') };
    }
};
exports.SupportInboxController = SupportInboxController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Support chats, newest first' }),
    __param(0, (0, common_1.Query)('page')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SupportInboxController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id/messages'),
    (0, swagger_1.ApiOperation)({ summary: 'Messages of one support chat' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, chat_dto_1.GetMessagesQueryDto]),
    __metadata("design:returntype", Promise)
], SupportInboxController.prototype, "messages", null);
__decorate([
    (0, common_1.Post)(':id/messages'),
    (0, swagger_1.ApiOperation)({ summary: 'Answer as HoroHouse support' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, SupportReplyDto, Object]),
    __metadata("design:returntype", Promise)
], SupportInboxController.prototype, "reply", null);
exports.SupportInboxController = SupportInboxController = __decorate([
    (0, swagger_1.ApiTags)('Support inbox'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('chat/support-inbox'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_guard_1.Roles)(user_schema_1.UserRole.ADMIN),
    (0, team_areas_1.Area)('support'),
    __metadata("design:paramtypes", [chat_service_1.ChatService,
        chat_gateway_1.ChatGateway])
], SupportInboxController);
//# sourceMappingURL=support-inbox.controller.js.map