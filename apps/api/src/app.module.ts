import { Module } from '@nestjs/common';
import { CashModule } from './cash/cash.module';
import { FxModule } from './fx/fx.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AssetsService } from './assets/assets.service';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { AssetsController } from './assets/assets.controller';
import { AuthService } from './auth/auth.service';
import { MailService } from './mail/mail.service';
import { AuthModule } from './auth/auth.module';
import { JwtService } from '@nestjs/jwt';
import configuration from './config/configuration';
import { UsersModule } from './users/users.module';
import { UsersService } from './users/users.service';
import { PrismaService } from './prisma/prisma.service';
import { PortfoliosModule } from './portfolios/portfolios.module';
import { AssetsModule } from './assets/assets.module';
import { MixedAssetsModule } from './mixed-assets/mixed-assets.module';
import refreshJwtConfig from './config/refresh-jwt-config';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { UploadModule } from './upload/upload.module';
import { TransactionsModule } from './transactions/transactions.module';
import { RealEstateModule } from './real-estate/real-estate.module';
import { BondsModule } from './bonds/bonds.module';
import { VaultModule } from './vault/vault.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { DEFAULT_LIMIT } from './common/throttle';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration, refreshJwtConfig] }),
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ...DEFAULT_LIMIT }] }),
    HttpModule,
    UsersModule,
    AuthModule,
    PortfoliosModule,
    TransactionsModule,
    AssetsModule,
    MixedAssetsModule,
    RealEstateModule,
    BondsModule,
    VaultModule,
    CashModule,
    FxModule,
    PrometheusModule.register(),
    UploadModule
  ],
  controllers: [AppController, AssetsController],
  providers: [AppService, AssetsService, AuthService, MailService, JwtService, UsersService, PrismaService, {
    provide: APP_INTERCEPTOR,
    useClass: LoggingInterceptor
  }],
})
export class AppModule {}
