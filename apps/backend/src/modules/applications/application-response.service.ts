import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LicenceApplication, RequestDocumentCode, RespondFields } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';
import { closeOverdue } from './application-expiry';
import { ApplicationsService } from './applications.service';
import { checkResponse, DocumentStorage, UploadedDocument } from './document-storage';

const STALE = 'This application is no longer waiting for that information';

export type ResponseFiles = Partial<Record<RequestDocumentCode, UploadedDocument[]>>;

/** The applicant's answer to an information request: the application returns to review. */
@Injectable()
export class ApplicationResponseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorage,
    private readonly applications: ApplicationsService,
  ) {}

  async respond(
    ownerId: string,
    id: string,
    { requestId, answers = [] }: RespondFields,
    files: ResponseFiles,
  ): Promise<LicenceApplication> {
    await closeOverdue(this.prisma);
    const application = await this.prisma.application.findFirst({
      where: { id, ownerId },
      select: {
        status: true,
        infoRequests: {
          select: { id: true, documents: true, questions: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!application) throw new NotFoundException('Application not found');
    const request = application.infoRequests[0];
    if (application.status !== 'INFO_REQUIRED' || request?.id !== requestId) {
      throw new ConflictException(STALE);
    }
    if (answers.length !== request.questions.length) {
      throw new BadRequestException('Answer every question');
    }
    const documents = checkResponse(files, request.documents as RequestDocumentCode[]);

    try {
      await this.storage.save(documents);
      await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const moved = await tx.application.updateMany({
          where: { id, ownerId, status: 'INFO_REQUIRED', respondBy: { gte: now } },
          data: { status: 'PENDING', respondBy: null },
        });
        const answered = await tx.infoRequest.updateMany({
          where: { id: requestId, applicationId: id, respondedAt: null },
          data: { answers, respondedAt: now },
        });
        if (!moved.count || !answered.count) throw new ConflictException(STALE);
        await tx.applicationDocument.createMany({
          data: documents.map(({ buffer: _, ...document }) => ({
            ...document,
            applicationId: id,
            infoRequestId: requestId,
          })),
        });
      });
    } catch (error) {
      await this.storage.remove(documents);
      throw error;
    }
    return this.applications.getOwn(ownerId, id);
  }
}
