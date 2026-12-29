import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ThrottlerGuard } from '@nestjs/throttler';
import { REQUEST_DOCUMENT_CODES, UPLOAD_MAX_BYTES } from '@petlanka/types';
import type { AuthenticatedUser, LicenceApplication, PaginatedResponse } from '@petlanka/types';
import { ApplicationResponseService } from '../../applications/application-response.service';
import type { ResponseFiles } from '../../applications/application-response.service';
import { ApplicationsService } from '../../applications/applications.service';
import type { UploadedDocuments } from '../../applications/document-storage';
import { ApplicationIdDto, DocumentParamsDto } from '../../applications/dto/application-params.dto';
import { ApplicationQueryDto } from '../../applications/dto/application-query.dto';
import { RespondDto } from '../../applications/dto/respond.dto';
import { SubmitApplicationDto } from '../../applications/dto/submit-application.dto';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';

@Controller({ path: 'client/applications', version: '1' })
@UseGuards(JwtGuard)
export class ClientApplicationsController {
  constructor(
    private readonly applications: ApplicationsService,
    private readonly responses: ApplicationResponseService,
  ) {}

  // Files stay in memory until their content has been checked.
  @Post()
  @UseGuards(ThrottlerGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'vaccination', maxCount: 1 },
      ],
      { limits: { fileSize: UPLOAD_MAX_BYTES, files: 2, fields: 20, fieldSize: 1024 } },
    ),
  )
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitApplicationDto,
    @UploadedFiles() files: UploadedDocuments | undefined,
  ): Promise<LicenceApplication> {
    return this.applications.submit(user.id, dto, files ?? {});
  }

  @Post(':id/response')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      REQUEST_DOCUMENT_CODES.map((name) => ({ name, maxCount: 1 })),
      // a 500 character answer in Sinhala or Tamil is up to 1500 bytes
      { limits: { fileSize: UPLOAD_MAX_BYTES, files: 4, fields: 10, fieldSize: 2048 } },
    ),
  )
  respond(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
    @Body() dto: RespondDto,
    @UploadedFiles() files: ResponseFiles | undefined,
  ): Promise<LicenceApplication> {
    return this.responses.respond(user.id, id, dto, files ?? {});
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ApplicationQueryDto,
  ): Promise<PaginatedResponse<LicenceApplication>> {
    return this.applications.listOwn(user.id, query);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
  ): Promise<LicenceApplication> {
    return this.applications.getOwn(user.id, id);
  }

  @Get(':id/documents/:documentId')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  async document(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { id, documentId }: DocumentParamsDto,
  ): Promise<StreamableFile> {
    const file = await this.applications.getOwnDocument(user.id, id, documentId);
    return new StreamableFile(file.data, {
      type: file.mimeType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }
}
