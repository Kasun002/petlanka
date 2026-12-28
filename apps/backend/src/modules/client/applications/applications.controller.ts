import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { ClientTypeGuard } from '../../auth/guards/client-type.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type {
  ApplicationDetailDto,
  ApplicationResponseDto,
  ApplicationSummaryDto,
  AuthenticatedUser,
  CreateApplicationResultDto,
} from '@petlanka/types';
import { ApplicationsService } from './applications.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { RespondApplicationDto } from './dto/respond-application.dto';

@UseGuards(JwtGuard, ClientTypeGuard)
@Controller({ path: 'client/applications', version: '1' })
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  listApplications(@CurrentUser() user: AuthenticatedUser): Promise<ApplicationSummaryDto[]> {
    return this.applications.listApplications(user.id);
  }

  @Get(':id')
  getApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') appId: string,
  ): Promise<ApplicationDetailDto> {
    return this.applications.getApplication(user.id, appId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateApplicationDto,
  ): Promise<CreateApplicationResultDto> {
    return this.applications.createApplication(user.id, dto);
  }

  @Post(':id/respond')
  @HttpCode(HttpStatus.CREATED)
  respondToApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') appId: string,
    @Body() dto: RespondApplicationDto,
  ): Promise<ApplicationResponseDto> {
    return this.applications.respondToApplication(user.id, appId, dto);
  }
}
