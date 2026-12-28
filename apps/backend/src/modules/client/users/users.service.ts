import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { UserProfileDto } from '@petlanka/types';
import type { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<UserProfileDto> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        nic: true,
        phone: true,
        email: true,
        province: true,
        district: true,
        city: true,
        streetAddress: true,
      },
    });
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<UserProfileDto> {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
      select: {
        id: true,
        fullName: true,
        nic: true,
        phone: true,
        email: true,
        province: true,
        district: true,
        city: true,
        streetAddress: true,
      },
    });
  }
}
