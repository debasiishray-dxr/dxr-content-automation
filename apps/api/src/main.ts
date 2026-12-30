import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { createOriginCheckMiddleware } from './common/origin-check.middleware';
import type { AppEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const configService = app.get<ConfigService<AppEnv, true>>(ConfigService);
  const logger = new Logger('Bootstrap');

  const port = configService.get('PORT', { infer: true });
  const apiPrefix = configService.get('API_PREFIX', { infer: true });
  const corsOrigin = configService.get('CORS_ORIGIN', { infer: true });
  const trustProxy = configService.get('TRUST_PROXY', { infer: true });
  const enableSwagger = configService.get('ENABLE_SWAGGER', { infer: true });
  const cookieName = configService.get('SESSION_COOKIE_NAME', { infer: true });

  const allowedOrigins = corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (trustProxy) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cookieParser());
  app.use(createOriginCheckMiddleware(allowedOrigins));

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.setGlobalPrefix(apiPrefix);
  app.enableShutdownHooks();

  if (enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('DXR SocialFlow AI API')
      .setDescription(
        'Private single-administrator REST API for DXR SocialFlow AI (Phase 1 Foundation).',
      )
      .setVersion('0.1.0')
      .addCookieAuth(cookieName)
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: false,
      },
    });
    logger.log(`OpenAPI documentation available at http://localhost:${port}/api/docs`);
  }

  await app.listen(port);
  logger.log(`DXR SocialFlow AI API listening on http://localhost:${port}/${apiPrefix}`);
}

void bootstrap();
