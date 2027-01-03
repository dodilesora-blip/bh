import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsDateString, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { SpecialOffersService } from './special-offers.service';

export class OfferQuoteDto {
  @IsMongoId() conversationId: string;
  @IsMongoId() propertyId: string;
  @IsOptional() @IsMongoId() roomId?: string;
  @IsDateString() checkIn: string;
  @IsDateString() checkOut: string;
  @IsInt() @Min(1) @Max(50) adults: number;
  @IsOptional() @IsInt() @Min(0) @Max(50) children?: number;
}
export class SendOfferDto extends OfferQuoteDto {
  /** XAF for the whole stay */
  @IsInt() @Min(1) total: number;
}

@ApiTags('Special offers')
@ApiBearerAuth('JWT-auth')
@Controller('special-offers')
@UseGuards(JwtAuthGuard)
export class SpecialOffersController {
  constructor(private readonly offers: SpecialOffersService) {}

  @Post('quote')
  @ApiOperation({ summary: 'What the stay normally costs (host)' })
  quote(@Req() req: any, @Body() dto: OfferQuoteDto) {
    return this.offers.quote(req.user, dto);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Host sends a guest a private price in their chat' })
  send(@Req() req: any, @Body() dto: SendOfferDto) {
    return this.offers.send(req.user, dto);
  }

  @Get('conversation/:id')
  @ApiOperation({ summary: 'The offers of a chat, and where each one stands' })
  forConversation(@Req() req: any, @Param('id') id: string) {
    return this.offers.forConversation(req.user, id);
  }

  @Post(':id/accept')
  @ApiOperation({ summary: 'Guest accepts: returns the booking to pay' })
  accept(@Req() req: any, @Param('id') id: string) {
    return this.offers.accept(req.user, id);
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Host takes the offer back' })
  withdraw(@Req() req: any, @Param('id') id: string) {
    return this.offers.withdraw(req.user, id);
  }
}
