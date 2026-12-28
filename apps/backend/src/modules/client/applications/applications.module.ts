import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { KafkaProducerModule } from '../../shared/kafka/kafka-producer.module';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [AuthModule, KafkaProducerModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
