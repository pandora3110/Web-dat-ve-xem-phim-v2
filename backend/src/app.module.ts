 
import { Module } from '@nestjs/common';
import { BookingsModule } from './modules/bookings/bookings.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { ShowtimesModule } from './modules/showtimes/showtimes.module';
import { MoviesModule } from './modules/movies/movies.module';
import { TheatersModule } from './modules/theaters/theaters.module';
import { AdminModule } from './modules/admin/admin.module';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PaymentModule } from './payment/payment.module';
@Module({
  imports: [
    AuthModule,
     MoviesModule,
     TheatersModule,
    BookingsModule,
    RedisModule,
    ShowtimesModule,
    AdminModule,
    PaymentModule,
  ],
  providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  { provide: APP_GUARD, useClass: RolesGuard },
],
 
})
export class AppModule {}