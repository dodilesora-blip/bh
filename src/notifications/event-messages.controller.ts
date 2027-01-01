import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Model } from 'mongoose';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { Area } from '../auth/team-areas';
import { isValidUnsubscribeToken } from '../newsletter/unsubscribe-token';
import { User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { EventSettingDto } from './dto/event-setting.dto';
import { EventMessagesService } from './event-messages.service';

@ApiTags('Notifications')
@Controller('event-messages')
@UseGuards(ThrottlerGuard)
export class EventMessagesController {
  constructor(private readonly events: EventMessagesService, @InjectModel(User.name) private users: Model<UserDocument>) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN) @Area('notifications')
  list() {
    return this.events.list();
  }

  /** The link at the bottom of each email: no more messages of this kind, on the phone either */
  @Get('stop')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Header('Content-Type', 'text/html; charset=utf-8')
  async stop(@Query('email') email: string, @Query('token') token: string): Promise<string> {
    const ok = typeof email === 'string' && typeof token === 'string' && isValidUnsubscribeToken(email, token);
    if (ok) await this.users.updateOne({ email }, { $set: { 'notificationPrefs.offers': false } });
    const [title, text] = ok
      ? ['C’est noté / Done', 'Vous ne recevrez plus nos messages de fêtes ni nos conseils. Vos réservations et vos messages arrivent toujours. / You will no longer get our holiday messages or tips. Your bookings and messages still reach you.']
      : ['Lien non valide / Invalid link', 'Utilisez le lien de votre dernier e-mail. / Use the link in your latest email.'];
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HoroHouse</title></head>
<body style="font-family:system-ui,sans-serif;background:#f7f7f7;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;box-sizing:border-box">
<div style="background:#fff;border-radius:20px;padding:32px;max-width:420px;text-align:center"><h1 style="font-size:22px;color:#222;margin:0 0 10px">${title}</h1><p style="color:#6a6a6a;line-height:1.5;margin:0">${text}</p></div></body></html>`;
  }

  @Patch(':key')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN) @Area('notifications')
  change(@Param('key') key: string, @Body() dto: EventSettingDto) {
    return this.events.change(key, dto);
  }

  /** Sends it to the person asking, and nobody else */
  @Post(':key/test')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN) @Area('notifications')
  test(@Param('key') key: string, @Req() req: any) {
    return this.events.test(key, String(req.user?.userId ?? req.user?._id ?? req.user?.id));
  }
}
