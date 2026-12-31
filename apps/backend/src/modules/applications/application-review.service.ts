import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ApplicationStatus, AuthenticatedUser, RequestInfoBody } from '@petlanka/types';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { notifyOwner } from '../notifications/notify';
import { today } from '../pets/pet-status';
import { closeOverdue } from './application-expiry';
import { scopeFor } from './application-scope';
import { yearNumber } from './application.mapper';

const DAY_MS = 24 * 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;

/** Officer decisions. Each is a status change that only succeeds from the allowed statuses. */
@Injectable()
export class ApplicationReviewService {
  constructor(private readonly prisma: PrismaService) {}

  /** Approves and issues the pet's licence. */
  async approve(admin: AuthenticatedUser, id: string): Promise<void> {
    const data = { status: 'APPROVED' as const, decidedById: admin.id, decidedAt: new Date() };
    await this.transition(admin, id, ['PENDING'], data, (tx) => this.issueLicence(tx, id));
    await notifyOwner(this.prisma, id, 'APPLICATION_APPROVED');
  }

  async reject(admin: AuthenticatedUser, id: string, reason: string): Promise<void> {
    await this.transition(admin, id, ['PENDING', 'INFO_REQUIRED'], {
      status: 'REJECTED',
      rejectionReason: reason,
      respondBy: null,
      decidedById: admin.id,
      decidedAt: new Date(),
    });
    await notifyOwner(this.prisma, id, 'APPLICATION_REJECTED');
  }

  async requestInfo(admin: AuthenticatedUser, id: string, body: RequestInfoBody): Promise<void> {
    const { documents, questions, message, deadlineDays } = body;
    if (documents.length === 0 && questions.length === 0) {
      throw new BadRequestException('Ask for at least one document or question');
    }
    const respondBy = new Date(Date.now() + deadlineDays * DAY_MS);
    const data = { status: 'INFO_REQUIRED' as const, respondBy };
    await this.transition(admin, id, ['PENDING'], data, async (tx) => {
      await tx.infoRequest.create({
        data: {
          applicationId: id,
          createdById: admin.id,
          documents,
          questions,
          answers: [],
          message,
          respondBy,
        },
      });
    });
    // a later request about the same application is a new event
    await notifyOwner(this.prisma, id, 'INFO_REQUESTED', respondBy.toISOString());
  }

  async saveNotes(admin: AuthenticatedUser, id: string, notes: string): Promise<void> {
    const { count } = await this.prisma.application.updateMany({
      where: { id, ...scopeFor(admin) },
      data: { reviewNotes: notes || null },
    });
    if (!count) throw new NotFoundException('Application not found');
  }

  /**
   * The status is checked by the update itself, which locks the row: of two admins acting at once,
   * the second finds no matching row and gets 409. The same update holds a reviewer to their own
   * assignments, even if reassigned a moment ago.
   */
  private async transition(
    admin: AuthenticatedUser,
    id: string,
    from: ApplicationStatus[],
    data: Prisma.ApplicationUncheckedUpdateManyInput,
    then?: (tx: Tx) => Promise<void>,
  ): Promise<void> {
    await closeOverdue(this.prisma);
    const scope = scopeFor(admin);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.application.updateMany({
        where: { id, status: { in: from }, ...scope },
        data,
      });
      if (!count) {
        const found = await tx.application.findFirst({
          where: { id, ...scope },
          select: { id: true },
        });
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
