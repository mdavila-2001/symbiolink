import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Liveness only: it must not depend on Redis or any downstream service.
  @Get('health')
  health(): { status: string } {
    return { status: 'up' };
  }
}
