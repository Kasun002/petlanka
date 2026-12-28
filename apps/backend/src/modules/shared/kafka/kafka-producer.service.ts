import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import type { DomainEvent } from '@petlanka/types';

export const KAFKA_TOPIC = 'petlanka.domain-events';

@Injectable()
export class KafkaProducerService implements OnModuleInit {
  private readonly logger = new Logger(KafkaProducerService.name);

  constructor(@Inject('KAFKA_CLIENT') private readonly client: ClientKafka) {}

  async onModuleInit(): Promise<void> {
    await this.client.connect();
  }

  async emit<T>(event: DomainEvent<T>): Promise<void> {
    try {
      this.client.emit(KAFKA_TOPIC, {
        key: event.eventType,
        value: JSON.stringify(event),
      });
    } catch (err) {
      // ponytail: fire-and-forget — upgrade to transactional outbox pattern
      // when notification delivery SLA is formally defined
      this.logger.error('Kafka emit failed', err);
    }
  }
}
