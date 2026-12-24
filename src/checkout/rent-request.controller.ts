import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { Roles, RolesGuard } from '../auth/guards/roles.guard';
import { InitiateTenantChargeDto } from '../split-payments/dto/split-payment.dto';
import { SplitPaymentsService } from '../split-payments/split-payments.service';
import { UserRole } from '../users/schemas/user.schema';
import { CheckoutService } from './checkout.service';

/**
 * A landlord sends a Mobile Money prompt to a tenant's phone for their share of the rent.
 *
 * It is a normal checkout payment in the tenant's name, so CamerPay's confirmation reaches the
 * rent. (It used to go to CamerPay on its own, with a reference no webhook knew: the tenant
 * paid and the rent stayed unpaid.) Same address as before, for the phone apps already installed;
 * it lives here because checkout depends on split-payments and not the other way round.
 */
@ApiTags('Split Payments')
@ApiBearerAuth('JWT-auth')
@Controller('split-payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RentRequestController {
  constructor(
    private readonly checkout: CheckoutService,
    private readonly rent: SplitPaymentsService,
  ) {}

  // /charge: phone apps already installed. /request: the website, so its button can't reach a
  // server that still has the old, unrecorded charge.
  @Post(['cycles/:cycleId/charge', 'cycles/:cycleId/request'])
  @Roles(UserRole.LANDLORD, UserRole.AGENT, UserRole.ADMIN)
  @ApiOperation({ summary: 'Send a Mobile Money request to a tenant for what is left of their share' })
  async request(@Param('cycleId') cycleId: string, @Req() req: any, @Body() dto: InitiateTenantChargeDto) {
    await this.rent.assertCanRequest(cycleId, dto.tenantUserId, String(req.user._id), req.user.role === UserRole.ADMIN);
    const payment = await this.checkout.requestRent(dto.tenantUserId, {
      cycleId,
      phone: dto.momoPhone,
      operator: dto.momoProvider === 'mtn' ? 'mtn_momo' : 'orange_money',
    });
    void this.rent.tellTenantRequested(cycleId, dto.tenantUserId, payment.amount);
    // Not the whole payment: it belongs to the tenant
    return { message: 'Payment request sent. The tenant approves it on their phone.', reference: payment.id, amount: payment.amount, expiresAt: payment.expiresAt };
  }
}
