import { Injectable, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as qs from 'qs';
import { BookingStatus, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PaymentService {
  constructor(private prisma: PrismaService) {}

  private sortObject(obj: Record<string, any>) {
    const sorted: Record<string, string> = {};
    const keys = Object.keys(obj).sort();
    for (const key of keys) {
      if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
        sorted[key] = encodeURIComponent(String(obj[key])).replace(/%20/g, '+');
      }
    }
    return sorted;
  }

  private formatDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      date.getFullYear() +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      pad(date.getSeconds())
    );
  }

  // 1. Tạo URL chuyển hướng sang cổng thanh toán VNPay
  async createVnpayUrl(bookingId: number, ipAddr: string) {
    const id = BigInt(bookingId);
    const booking = await this.prisma.booking.findUnique({
      where: { id },
    });
    if (!booking) {
      throw new BadRequestException('Không tìm thấy đơn đặt vé');
    }

    // Lưu hoặc cập nhật bản ghi Payment ở trạng thái PENDING
    await this.prisma.payment.upsert({
      where: { bookingId: id },
      update: {
        amount: booking.totalPrice,
        status: PaymentStatus.PENDING,
        method: 'VNPAY',
      },
      create: {
        bookingId: id,
        amount: booking.totalPrice,
        status: PaymentStatus.PENDING,
        method: 'VNPAY',
      },
    });

    const tmnCode = process.env.VNP_TMN_CODE!;
    const secretKey = process.env.VNP_HASH_SECRET!;
    const vnpUrl = process.env.VNP_URL!;
    const returnUrl = process.env.VNP_RETURN_URL!;

    const now = new Date();
    const txnRef = `${booking.id.toString()}_${now.getTime()}`;
    const amount = Math.round(Number(booking.totalPrice) * 100); // VNPay yêu cầu nhân 100 và là số nguyên

    let vnpParams: Record<string, any> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: `Thanh toan ve xem phim #${booking.id.toString()}`,
      vnp_OrderType: 'other',
      vnp_Amount: amount,
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: ipAddr || '127.0.0.1',
      vnp_CreateDate: this.formatDate(now),
    };

    vnpParams = this.sortObject(vnpParams);

    const signData = qs.stringify(vnpParams, { encode: false });
    const hmac = crypto.createHmac('sha512', secretKey);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
    vnpParams['vnp_SecureHash'] = signed;

    const paymentUrl = vnpUrl + '?' + qs.stringify(vnpParams, { encode: false });
    return { paymentUrl };
  }

  // 2. Xác thực kết quả trả về từ VNPay (qua returnUrl)
  async verifyVnpayReturn(query: Record<string, any>) {
    const vnpParams = { ...query };
    const secureHash = vnpParams['vnp_SecureHash'];
    delete vnpParams['vnp_SecureHash'];
    delete vnpParams['vnp_SecureHashType'];

    const sortedParams = this.sortObject(vnpParams);
    const secretKey = process.env.VNP_HASH_SECRET!;
    const signData = qs.stringify(sortedParams, { encode: false });
    const hmac = crypto.createHmac('sha512', secretKey);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    if (secureHash !== signed) {
      return { success: false, message: 'Chữ ký không hợp lệ!' };
    }

    const responseCode = vnpParams['vnp_ResponseCode'];
    const txnRef = decodeURIComponent(vnpParams['vnp_TxnRef'] || '');
    const bookingIdStr = txnRef.split('_')[0];

    if (!bookingIdStr) {
      return { success: false, message: 'Không tìm thấy mã đơn đặt vé!' };
    }

    const id = BigInt(bookingIdStr);

    if (responseCode === '00') {
      await this.prisma.$transaction([
        this.prisma.booking.update({
          where: { id },
          data: { status: BookingStatus.CONFIRMED },
        }),
        this.prisma.payment.updateMany({
          where: { bookingId: id },
          data: { status: PaymentStatus.SUCCESS },
        }),
      ]);

      return {
        success: true,
        bookingId: bookingIdStr,
        message: 'Thanh toán thành công!',
      };
    }

    await this.prisma.payment.updateMany({
      where: { bookingId: id },
      data: { status: PaymentStatus.FAILED },
    });

    return {
      success: false,
      bookingId: bookingIdStr,
      message: `Thanh toán thất bại (Mã lỗi: ${responseCode})`,
    };
  }
}