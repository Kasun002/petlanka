import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthenticatedUser, ClientProfile } from '@petlanka/types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { JwtGuard } from '../../auth/guards/jwt.guard';
import { UsersService } from '../../users/users.service';
import { UpdateClientProfileDto } from './dto/update-client-profile.dto';

@Controller({ path: 'client/me', version: '1' })
@UseGuards(JwtGuard)
export class ClientMeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<ClientProfile> {
    return this.users.getProfile(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateClientProfileDto,
  ): Promise<ClientProfile> {
    return this.users.updateProfile(user.id, dto);
  }
}
