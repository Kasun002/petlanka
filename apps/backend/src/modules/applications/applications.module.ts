import { Module } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { DocumentStorage } from './document-storage';

@Module({
  providers: [ApplicationsService, DocumentStorage],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
