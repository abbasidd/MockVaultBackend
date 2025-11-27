import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as bodyParser from 'body-parser';
import * as compression from 'compression';
import helmet from 'helmet';
import * as basicAuth from 'express-basic-auth';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';
import { AllExceptionsFilter } from './common/filters/api-exception.filter';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor';

dotenv.config();
async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: false,
  });
  app.setGlobalPrefix('api/v1');
  const basicAuthUsers: Record<string, string> = {};
  const swaggerUser = process.env.SWAGGER_USER;
  const swaggerPassword = process.env.SWAGGER_PASSWORD;
  if (swaggerUser && swaggerPassword) {
    basicAuthUsers[swaggerUser] = swaggerPassword;
    app.use(
      ['/docs', '/docs-json'],
      basicAuth({
        challenge: true,
        users: basicAuthUsers,
      }),
    );
  }


  // Apply the global interceptor for success responses
  app.useGlobalInterceptors(new ApiResponseInterceptor());

  // Apply the global filter for error responses
  app.useGlobalFilters(new AllExceptionsFilter());


  app.use(compression());
  app.use(helmet());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim())
    : true;

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle('MockVault API')
    .setDescription('The MockVault API documentation')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  console.log(`Server listening on port ${port}`);
}

bootstrap();
