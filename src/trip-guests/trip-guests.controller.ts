import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { TripGuestsService } from './trip-guests.service';

export class JoinTripDto {
  @IsString() @Length(8, 12) code: string;
}

@ApiTags('Trip guests')
@ApiBearerAuth('JWT-auth')
@Controller('trip-guests')
@UseGuards(JwtAuthGuard)
export class TripGuestsController {
  constructor(private readonly trips: TripGuestsService) {}

  @Post('join')
  // A few tries a minute: codes can't be guessed
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @ApiOperation({ summary: 'Join a trip with its code' })
  join(@Req() req: any, @Body() dto: JoinTripDto) {
    return this.trips.join(req.user, dto.code);
  }

  @Get('joined')
  @ApiOperation({ summary: 'The trips I travel along on' })
  joined(@Req() req: any) {
    return this.trips.joined(req.user);
  }

  @Get('joined/:bookingId')
  @ApiOperation({ summary: 'One of them: dates, address, arrival guide' })
  trip(@Req() req: any, @Param('bookingId') id: string) {
    return this.trips.trip(req.user, id);
  }

  @Delete('joined/:bookingId')
  @ApiOperation({ summary: 'Leave a trip' })
  leave(@Req() req: any, @Param('bookingId') id: string) {
    return this.trips.leave(req.user, id);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'Who joined my trip, and its code' })
  mine(@Req() req: any, @Param('bookingId') id: string) {
    return this.trips.mine(req.user, id);
  }

  @Post('booking/:bookingId/code')
  @ApiOperation({ summary: 'Get a code to share' })
  open(@Req() req: any, @Param('bookingId') id: string) {
    return this.trips.open(req.user, id);
  }

  @Delete('booking/:bookingId/code')
  @ApiOperation({ summary: 'The code stops working' })
  close(@Req() req: any, @Param('bookingId') id: string) {
    return this.trips.close(req.user, id);
  }

  @Delete('booking/:bookingId/people/:userId')
  @ApiOperation({ summary: 'Take someone off my trip' })
  remove(@Req() req: any, @Param('bookingId') id: string, @Param('userId') userId: string) {
    return this.trips.remove(req.user, id, userId);
  }
}
