import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ASSIGN_ROLES } from '@petlanka/types';
import type { AssignApplicationsResponse, AuthenticatedUser, Reviewer } from '@petlanka/types';
import { AssignmentService } from '../../applications/assignment.service';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AssignApplicationsDto } from './dto/assign.dto';

@Controller({ path: 'admin/assignments', version: '1' })
@UseGuards(JwtGuard, RolesGuard)
@Roles(...ASSIGN_ROLES)
export class AdminAssignmentsController {
  constructor(private readonly assignments: AssignmentService) {}

  @Get('reviewers')
  reviewers(): Promise<Reviewer[]> {
    return this.assignments.reviewers();
  }

  @Post()
  @HttpCode(200)
  assign(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() body: AssignApplicationsDto,
  ): Promise<AssignApplicationsResponse> {
    return this.assignments.assign(body, admin.id);
  }
}
