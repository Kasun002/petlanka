import { CustomDecorator, SetMetadata } from '@nestjs/common';
import { RoleName } from '@petlanka/types';

export const Roles = (...roles: RoleName[]): CustomDecorator<string> => SetMetadata('roles', roles);
