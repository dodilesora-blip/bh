import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Public, Roles, RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/schemas/user.schema';
import { AudienceReportDto, AudienceTrackDto, LeaveOutDto } from './audience.dto';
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
