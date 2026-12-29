import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ApplicationStatus, RequestInfoBody } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { today } from '../pets/pet-status';
import { closeOverdue } from './application-expiry';
import { yearNumber } from './application.mapper';

const DAY_MS = 24 * 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;

/** Officer decisions. Each is a status change that only succeeds from the allowed statuses. */
@Injectable()
export class ApplicationReviewService {
  constructor(private readonly prisma: PrismaService) {}

  /** Approves and issues the pet's licence. */
  approve(adminId: string, id: string): Promise<void> {
    const data = { status: 'APPROVED' as const, decidedById: adminId, decidedAt: new Date() };
    return this.transition(id, ['PENDING'], data, (tx) => this.issueLicence(tx, id));
  }

  reject(adminId: string, id: string, reason: string): Promise<void> {
    return this.transition(id, ['PENDING', 'INFO_REQUIRED'], {
      status: 'REJECTED',
      rejectionReason: reason,
      respondBy: null,
      decidedById: adminId,
      decidedAt: new Date(),
    });
  }

  async requestInfo(adminId: string, id: string, body: RequestInfoBody): Promise<void> {
    const { documents, questions, message, deadlineDays } = body;
    if (documents.length === 0 && questions.length === 0) {
      throw new BadRequestException('Ask for at least one document or question');
    }
    const respondBy = new Date(Date.now() + deadlineDays * DAY_MS);
    await this.transition(id, ['PENDING'], { status: 'INFO_REQUIRED', respondBy }, async (tx) => {
      await tx.infoRequest.create({
        data: {
          applicationId: id,
          createdById: adminId,
          documents,
          questions,
          answers: [],
          message,
          respondBy,
        },
      });
    });
  }

  async saveNotes(id: string, notes: string): Promise<void> {
    const { count } = await this.prisma.application.updateMany({
      where: { id },
      data: { reviewNotes: notes || null },
    });
    if (!count) throw new NotFoundException('Application not found');
  }

  /**
   * The status is checked by the update itself, which locks the row: of two admins acting at once,
   * the second finds no matching row and gets 409.
   */
  private async transition(
    id: string,
    from: ApplicationStatus[],
    data: Prisma.ApplicationUncheckedUpdateManyInput,
    then?: (tx: Tx) => Promise<void>,
  ): Promise<void> {
    await closeOverdue(this.prisma);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.application.updateMany({
        where: { id, status: { in: from } },
        data,
      });
      if (!count) {
        const found = await tx.application.findFirst({ where: { id }, select: { id: true } });
        if (!found) throw new NotFoundException('Application not found');
        throw new ConflictException('This application is not awaiting that decision');
      }
      await then?.(tx);
    });
  }

  private async issueLicence(tx: Tx, id: string): Promise<void> {
    const application = await tx.application.findFirst({
      where: { id },
      select: { seq: true, petId: true, licenceType: true },
    });
    if (!application) throw new NotFoundException('Application not found');
    const { seq, petId, licenceType } = application;
    const issuedAt = today();
    const expiresAt = new Date(issuedAt);
    expiresAt.setUTCFullYear(issuedAt.getUTCFullYear() + (licenceType === 'THREE_YEAR' ? 3 : 1));
    const { count } = await tx.pet.updateMany({
      where: { id: petId, licenceNumber: null },
      data: {
        licenceNumber: yearNumber('PL-LIC', issuedAt, seq),
        licenceType,
        licenceIssuedAt: issuedAt,
        licenceExpiresAt: expiresAt,
      },
    });
    if (!count) throw new ConflictException('This pet already has a licence');
  }
}
