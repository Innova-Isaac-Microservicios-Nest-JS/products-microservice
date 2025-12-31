import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
// import { ValidationPipe } from '@nestjs/common';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('Products Microservice');

  // Declaracion de como se conecta NATS a nuestro proyecto
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.NATS,
      options: {
        servers: 'nats://localhost:4222',
        name: 'PRODUCTS_MICROSERVICE',
      },
    },
  );

  await app.listen();

  logger.log('Products Microservice is running on Nats Server');
}
bootstrap();
