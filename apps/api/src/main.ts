import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';

async function bootstrap() {
  console.log(`
   aaaaa} 
  `);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });
  // Behind a load balancer req.ip is the proxy's address, so every user would
  // share one rate-limit bucket. Set TRUST_PROXY to the number of proxy hops in
  // production; leave it unset locally so X-Forwarded-For can't be spoofed.
  const proxyHops = Number(process.env.TRUST_PROXY);
  if (proxyHops > 0) app.set('trust proxy', proxyHops);
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors({
    origin: [
      'http://localhost:5173',
      'http://localhost:8081',
      'https://invapp-client.vercel.app',
      /^https:\/\/invapp-client-.*\.vercel\.app$/,
    ],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        console.log('Validation errors:', JSON.stringify(errors, null, 2));
        const formattedErrors = errors.map((err) => ({
          field: err.property,
          errors: Object.values(err.constraints || {}),
        }));
        return new BadRequestException({
          message: 'Validation failed',
          errors: formattedErrors,
        });
      },
    }),
  );
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
