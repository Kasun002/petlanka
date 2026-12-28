import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns true if the event was already processed (duplicate). */
  async isDuplicate(eventId: string): Promise<boolean> {
    try {
      await this.prisma.processedEvent.create({ data: { eventId } });
      return false;
    } catch {
      // unique constraint violation — already processed
      return true;
    }
  }
}
