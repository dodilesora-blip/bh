import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsMongoId, IsOptional, IsString, IsUrl, Length, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { Area } from '../auth/team-areas';
import { UserRole } from '../users/schemas/user.schema';
import { uploadBufferToCloudinary } from '../utils/cloudinary';
import { DamageClaimsService } from './damage-claims.service';

const PHOTO_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

export class CreateDamageClaimDto {
  @IsMongoId() bookingId: string;
  /** XAF */
  @IsInt() @Min(1) amount: number;
  @IsString() @Length(20, 2000) description: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(8) @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  photos: string[];
}
export class AnswerDamageClaimDto {
  @IsBoolean() agree: boolean;
  @IsOptional() @IsString() @MaxLength(2000) message?: string;
}
export class DecideDamageClaimDto {
  /** XAF the guest owes; 0 = nothing */
  @IsInt() @Min(0) amount: number;
  @IsString() @Length(3, 500) note: string;
}

@ApiTags('Damage')
@ApiBearerAuth('JWT-auth')
@Controller('damage-claims')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DamageClaimsController {
  constructor(private readonly claims: DamageClaimsService) {}

  @Post('photos')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload one photo of the damage' })
  async uploadPhoto(@Req() req: any) {
    const data = await req.file({ limits: { fileSize: 15 * 1024 * 1024 } });
    if (!data) throw new BadRequestException('No file uploaded');
    if (!PHOTO_MIME_TYPES.includes(String(data.mimetype).toLowerCase())) throw new BadRequestException('Upload a photo (JPG, PNG, WEBP or HEIC)');
    const buffer: Buffer = await data.toBuffer();
    if (buffer.length > PHOTO_MAX_BYTES) throw new BadRequestException('The photo is too large (10 MB maximum)');
    const result = await uploadBufferToCloudinary(buffer, { folder: 'horohouse/damage-claims', resourceType: 'image' });
    return { url: result.secure_url };
  }

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Host asks the guest to pay for damage' })
  create(@Body() dto: CreateDamageClaimDto, @Req() req: any) {
    return this.claims.create(req.user, dto);
  }

  @Get('booking/:bookingId')
  @ApiOperation({ summary: 'The damage request on a booking, and whether the host can make one' })
  forBooking(@Param('bookingId') bookingId: string, @Req() req: any) {
    return this.claims.forBooking(req.user, bookingId);
  }

  @Get('admin/list')
  @Roles(UserRole.ADMIN) @Area('issues')
  @ApiOperation({ summary: 'Damage requests (Admin)' })
  adminList(@Query('state') state?: string) {
    return this.claims.adminList(state === 'done' ? 'done' : 'open');
  }

  @Post('admin/:id/decide')
  @Roles(UserRole.ADMIN) @Area('issues')
  @ApiOperation({ summary: 'Decide what the guest owes (Admin)' })
  decide(@Param('id') id: string, @Body() dto: DecideDamageClaimDto, @Req() req: any) {
    return this.claims.decide(req.user, id, dto);
  }

  @Post(':id/answer')
  @ApiOperation({ summary: 'Guest agrees, or explains why not' })
  answer(@Param('id') id: string, @Body() dto: AnswerDamageClaimDto, @Req() req: any) {
    return this.claims.answer(req.user, id, dto);
  }

  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Host takes the request back' })
  withdraw(@Param('id') id: string, @Req() req: any) {
    return this.claims.withdraw(req.user, id);
  }
}
