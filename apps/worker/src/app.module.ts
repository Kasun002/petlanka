import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './prisma.service';
import { IdempotencyService } from './idempotency.service';
import { EventsHandler } from './events.handler';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [EventsHandler],
  providers: [PrismaService, IdempotencyService],
})
export class AppModule {}
