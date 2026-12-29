import { Module } from '@nestjs/common';
import { AdminApplicationsService } from './admin-applications.service';
import { ApplicationResponseService } from './application-response.service';
import { ApplicationReviewService } from './application-review.service';
import { ApplicationsService } from './applications.service';
import { AssignmentService } from './assignment.service';
import { DocumentStorage } from './document-storage';

@Module({
  providers: [
    ApplicationsService,
    ApplicationResponseService,
    ApplicationReviewService,
    AdminApplicationsService,
    AssignmentService,
    DocumentStorage,
  ],
  exports: [
    ApplicationsService,
    ApplicationResponseService,
    ApplicationReviewService,
    AdminApplicationsService,
    AssignmentService,
  ],
})
export class ApplicationsModule {}
