import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ApplicationDocument, DocumentKind } from '@petlanka/types';

/** The parts of a multer memory-storage file that are used. Its name and declared type are not. */
export interface UploadedDocument {
  buffer: Buffer;
  size: number;
}

export interface UploadedDocuments {
  photo?: UploadedDocument[];
  vaccination?: UploadedDocument[];
}

export interface CheckedDocument {
  kind: DocumentKind;
  mimeType: ApplicationDocument['mimeType'];
  size: number;
  storedName: string;
  buffer: Buffer;
}

const TYPES = [
  { mimeType: 'image/jpeg', extension: 'jpg', magic: Buffer.from([0xff, 0xd8, 0xff]) },
  { mimeType: 'image/png', extension: 'png', magic: Buffer.from('\x89PNG\r\n\x1a\n', 'latin1') },
  { mimeType: 'application/pdf', extension: 'pdf', magic: Buffer.from('%PDF-') },
] as const;

/** Judges a file by its first bytes and gives it a generated name. */
function check(file: UploadedDocument, kind: DocumentKind): CheckedDocument {
  const type = TYPES.find(({ magic }) => file.buffer.subarray(0, magic.length).equals(magic));
  if (!type || (kind === 'PHOTO' && type.mimeType === 'application/pdf')) {
    throw new BadRequestException(
      kind === 'PHOTO'
        ? 'The pet photo must be a JPG or PNG file'
        : 'The vaccination record must be a JPG, PNG or PDF file',
    );
  }
  const storedName = `${randomUUID()}.${type.extension}`;
  return { kind, mimeType: type.mimeType, size: file.size, storedName, buffer: file.buffer };
}

export function checkDocuments({ photo, vaccination }: UploadedDocuments): CheckedDocument[] {
  if (!vaccination?.[0]) throw new BadRequestException('A vaccination record is required');
  const documents = [check(vaccination[0], 'VACCINATION')];
  if (photo?.[0]) documents.push(check(photo[0], 'PHOTO'));
  return documents;
}

/** Files on local disk, outside anything that is served statically. */
@Injectable()
export class DocumentStorage {
  private readonly directory: string;

  constructor(config: ConfigService) {
    this.directory = resolve(config.get<string>('UPLOAD_DIR') ?? 'uploads');
  }

  async save(documents: CheckedDocument[]): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    await Promise.all(
      documents.map(({ storedName, buffer }) =>
        writeFile(join(this.directory, storedName), buffer, { flag: 'wx' }),
      ),
    );
  }

  async remove(documents: CheckedDocument[]): Promise<void> {
    await Promise.all(
      documents.map(({ storedName }) => rm(join(this.directory, storedName), { force: true })),
    );
  }

  /** `storedName` must come from the database, never from the request. */
  async read(storedName: string): Promise<Buffer> {
    try {
      return await readFile(join(this.directory, storedName));
    } catch {
      throw new NotFoundException('Document not found');
    }
  }
}
