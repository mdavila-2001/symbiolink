import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { DEFAULT_TEMPLATE_PORT } from './config/template.config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? DEFAULT_TEMPLATE_PORT);
}
await bootstrap();
