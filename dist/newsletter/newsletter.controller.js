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
exports.NewsletterController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const swagger_1 = require("@nestjs/swagger");
const newsletter_service_1 = require("./newsletter.service");
const newsletter_dto_1 = require("./dto/newsletter.dto");
const unsubscribe_token_1 = require("./unsubscribe-token");
let NewsletterController = class NewsletterController {
    newsletterService;
    constructor(newsletterService) {
        this.newsletterService = newsletterService;
    }
    subscribe(dto) {
        return this.newsletterService.subscribe(dto);
    }
    unsubscribe(email, token) {
        if (!(0, unsubscribe_token_1.isValidUnsubscribeToken)(email, token))
            throw new common_1.ForbiddenException('This unsubscribe link is not valid.');
        return this.newsletterService.unsubscribe(email);
    }
    async unsubscribeFromEmail(email, token) {
        const ok = (0, unsubscribe_token_1.isValidUnsubscribeToken)(email, token);
        if (ok)
            await this.newsletterService.unsubscribe(email);
        const [title, text] = ok
            ? [
                'You are unsubscribed',
                'You will no longer receive the HoroHouse newsletter. / Vous ne recevrez plus la newsletter HoroHouse.',
            ]
            : [
                'This link is not valid',
                'Use the unsubscribe link from your latest email. / Utilisez le lien de votre dernier e-mail.',
            ];
        return this.shortPage(title, text);
    }
    async confirm(email, token) {
        const ok = (0, unsubscribe_token_1.isValidConfirmToken)(email, token);
        if (ok)
            await this.newsletterService.confirm(email);
        return ok
            ? this.shortPage('You are subscribed / Vous êtes abonné', 'Thank you! You will receive the HoroHouse newsletter. / Merci ! Vous recevrez la newsletter HoroHouse.')
            : this.shortPage('This link is not valid / Ce lien n’est pas valide', 'Subscribe again on horohouse.com. / Inscrivez-vous de nouveau sur horohouse.com.');
    }
    shortPage(title, text) {
        return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HoroHouse</title></head>
<body style="font-family:system-ui,sans-serif;background:#F3F7FF;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px">
<div style="background:#fff;border-radius:20px;padding:32px;max-width:420px;text-align:center;box-shadow:0 10px 30px rgba(16,32,74,.08)">
<h1 style="font-size:22px;color:#10204A;margin:0 0 10px">${title}</h1><p style="color:#5B6785;line-height:1.5;margin:0">${text}</p></div></body></html>`;
    }
};
exports.NewsletterController = NewsletterController;
__decorate([
    (0, common_1.Post)('subscribe'),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Subscribe to newsletter' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [newsletter_dto_1.SubscribeNewsletterDto]),
    __metadata("design:returntype", void 0)
], NewsletterController.prototype, "subscribe", null);
__decorate([
    (0, common_1.Patch)('unsubscribe'),
    (0, swagger_1.ApiOperation)({
        summary: 'Unsubscribe from newsletter (signed link token required)',
    }),
    __param(0, (0, common_1.Query)('email')),
    __param(1, (0, common_1.Query)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], NewsletterController.prototype, "unsubscribe", null);
__decorate([
    (0, common_1.Get)('unsubscribe'),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, swagger_1.ApiOperation)({ summary: 'Unsubscribe from the newsletter email link' }),
    __param(0, (0, common_1.Query)('email')),
    __param(1, (0, common_1.Query)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], NewsletterController.prototype, "unsubscribeFromEmail", null);
__decorate([
    (0, common_1.Get)('confirm'),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, swagger_1.ApiOperation)({ summary: 'Confirm a newsletter subscription from the email link' }),
    __param(0, (0, common_1.Query)('email')),
    __param(1, (0, common_1.Query)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], NewsletterController.prototype, "confirm", null);
exports.NewsletterController = NewsletterController = __decorate([
    (0, swagger_1.ApiTags)('Newsletter'),
    (0, common_1.Controller)('newsletter'),
    __metadata("design:paramtypes", [newsletter_service_1.NewsletterService])
], NewsletterController);
//# sourceMappingURL=newsletter.controller.js.map