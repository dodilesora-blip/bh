// Salles de fête: see taken slots, ask for a date, and answer requests (see the service).
import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsArray, IsIn, IsInt, IsMongoId, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Public, RolesGuard } from '../auth/guards/roles.guard';
import { User } from '../users/schemas/user.schema';
import { HALL_SLOTS, type HallSlot } from '../properties/event-hall';
import { HallBookingsService } from './hall-bookings.service';

class RequestHallDto {
  @IsMongoId() propertyId: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsIn(HALL_SLOTS as unknown as string[]) slot: HallSlot;
  @Type(() => Number) @IsInt() @Min(1) @Max(100_000) guests: number;
  @IsOptional() @IsString() @Length(0, 40) eventType?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) extras?: string[];
  @IsOptional() @IsString() @Length(0, 1000) message?: string;
}

class ReasonDto {
  @IsOptional() @IsString() @Length(0, 500) reason?: string;
}

@ApiTags('hall-bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('hall-bookings')
export class HallBookingsController {
  constructor(private readonly halls: HallBookingsService) {}

  @Get('taken/:propertyId')
  @Public()
  @ApiOperation({ summary: 'Dates and slots already booked for a hall (for its calendar)' })
  taken(@Param('propertyId') propertyId: string, @Query('from') from?: string, @Query('days') days?: string) {
    return this.halls.taken(propertyId, from, days ? Number(days) : undefined);
  }

  @Post()
  @ApiOperation({ summary: 'Ask to book a hall for a date and slot' })
  request(@Body() dto: RequestHallDto, @Req() req: FastifyRequest & { user: User }) {
    return this.halls.request(dto, req.user);
  }

  @Get('mine')
  @ApiOperation({ summary: 'My hall requests and bookings' })
  mine(@Req() req: FastifyRequest & { user: User }) {
    return this.halls.mine(req.user);
  }

  @Get('hosting')
  @ApiOperation({ summary: 'Requests and bookings for the halls I own' })
  hosting(@Req() req: FastifyRequest & { user: User }) {
    return this.halls.hosting(req.user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: FastifyRequest & { user: User }) {
    return this.halls.findOne(id, req.user);
  }

  @Patch(':id/accept')
  accept(@Param('id') id: string, @Req() req: FastifyRequest & { user: User }) {
    return this.halls.accept(id, req.user);
  }

  @Patch(':id/decline')
  decline(@Param('id') id: string, @Body() dto: ReasonDto, @Req() req: FastifyRequest & { user: User }) {
    return this.halls.decline(id, dto.reason, req.user);
  }

  @Patch(':id/cancel')
  cancel(@Param('id') id: string, @Body() dto: ReasonDto, @Req() req: FastifyRequest & { user: User }) {
    return this.halls.cancel(id, dto.reason, req.user);
  }
}
