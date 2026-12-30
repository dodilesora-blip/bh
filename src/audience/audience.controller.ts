import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Public, Roles, RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AudienceHereDto, AudienceLiveDto, AudienceReportDto, AudienceTrackDto, LeaveOutDto } from './audience.dto';
import { AudienceService } from './audience.service';

@ApiTags('Audience')
@Controller('audience')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AudienceController {
  constructor(private readonly audience: AudienceService) {}

  @Post('acts')
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'What a visitor did: searches, listings opened, taps on a host’s contact' })
  async track(@Body() dto: AudienceTrackDto, @Req() req: any, @Headers('user-agent') ua?: string): Promise<void> {
    await this.audience.track(dto, req.user ?? null, ua);
  }

  // No limit of its own: phones behind one mobile network share an address
  @Post('here')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'The page a visitor has open, for those who accepted it' })
  async here(@Body() dto: AudienceHereDto, @Req() req: any, @Headers('user-agent') ua?: string): Promise<void> {
    await this.audience.here(dto, req.user ?? null, ua, req.ip);
  }

  @Get('live')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Who is here now, or was lately' })
  live(@Query() q: AudienceLiveDto) { return this.audience.live(q.minutes ?? 60); }

  @Get('live/:visitorId')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'What one person did in the last 30 days' })
  path(@Param('visitorId') visitorId: string) { return this.audience.path(visitorId); }

  @Get('report')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Who uses HoroHouse, where they are, what they do and how they came' })
  report(@Query() q: AudienceReportDto) { return this.audience.report(q); }

  @Get('options')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  options() { return this.audience.options(); }

  @Get('left-out')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  leftOut() { return this.audience.leftOutList(); }

  @Post('left-out')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  leaveOut(@Body() dto: LeaveOutDto) { return this.audience.leaveOut(dto.account); }

  @Delete('left-out/:id')
  @ApiBearerAuth()
  @Roles(UserRole.ADMIN)
  putBack(@Param('id') id: string) { return this.audience.putBack(id); }
}
