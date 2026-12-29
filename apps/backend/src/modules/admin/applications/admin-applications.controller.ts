import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { RoleName } from '@petlanka/types';
import type { AdminApplication, AdminApplicationList, AuthenticatedUser } from '@petlanka/types';
import { AdminApplicationsService } from '../../applications/admin-applications.service';
import { ApplicationReviewService } from '../../applications/application-review.service';
import { ApplicationIdDto, DocumentParamsDto } from '../../applications/dto/application-params.dto';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RejectApplicationDto, RequestInfoDto, ReviewNotesDto } from './dto/decision.dto';
import { ListAdminApplicationsDto } from './dto/list-admin-applications.dto';

// what each role sees is narrowed in the services (scopeFor)
const ALL_ROLES = Object.values(RoleName);

@Controller({ path: 'admin/applications', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
@Roles(...ALL_ROLES)
export class AdminApplicationsController {
  constructor(
    private readonly applications: AdminApplicationsService,
    private readonly review: ApplicationReviewService,
  ) {}

  @Get()
  list(
    @CurrentUser() admin: AuthenticatedUser,
    @Query() query: ListAdminApplicationsDto,
  ): Promise<AdminApplicationList> {
    return this.applications.list(query, admin);
  }

  @Get(':id')
  get(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
  ): Promise<AdminApplication> {
    return this.applications.get(id, admin);
  }

  @Get(':id/documents/:documentId')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  async document(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id, documentId }: DocumentParamsDto,
  ): Promise<StreamableFile> {
    const file = await this.applications.getDocument(id, documentId, admin);
    return new StreamableFile(file.data, {
      type: file.mimeType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Post(':id/approve')
  @HttpCode(200)
  async approve(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
  ): Promise<AdminApplication> {
    await this.review.approve(admin, id);
    return this.applications.get(id, admin);
  }

  @Post(':id/reject')
  @HttpCode(200)
  async reject(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
    @Body() { reason }: RejectApplicationDto,
  ): Promise<AdminApplication> {
    await this.review.reject(admin, id, reason);
    return this.applications.get(id, admin);
  }

  @Post(':id/request-info')
  @HttpCode(200)
  async requestInfo(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
    @Body() body: RequestInfoDto,
  ): Promise<AdminApplication> {
    await this.review.requestInfo(admin, id, body);
    return this.applications.get(id, admin);
  }

  @Put(':id/notes')
  async notes(
    @CurrentUser() admin: AuthenticatedUser,
    @Param() { id }: ApplicationIdDto,
    @Body() { notes }: ReviewNotesDto,
  ): Promise<AdminApplication> {
    await this.review.saveNotes(admin, id, notes);
    return this.applications.get(id, admin);
  }
}
