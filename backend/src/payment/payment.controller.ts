import { Controller, Post, Get, Param, Query, Req, ParseIntPipe } from '@nestjs/common';
import { PaymentService } from './payment.service';

@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post('vnpay/create/:bookingId')
  async createPayment(
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Req() req: any,
  ) {
    const ipAddr =
      req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
    return this.paymentService.createVnpayUrl(bookingId, String(ipAddr));
  }

  @Get('vnpay/return')
  async vnpayReturn(@Query() query: Record<string, any>) {
    return this.paymentService.verifyVnpayReturn(query);
  }
}