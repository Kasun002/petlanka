import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ClientProfile, UpdateClientProfileRequest } from '@petlanka/types';
import { PrismaService } from '../../prisma/prisma.service';

const PROFILE_SELECT = {
  id: true,
  fullName: true,
  nic: true,
  phone: true,
  email: true,
  province: true,
  district: true,
  city: true,
  streetAddress: true,
} as const;

// phone and email are OTP login identifiers: they are deliberately not writable here.
type ProfileData = UpdateClientProfileRequest & { isVerified?: boolean };

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(id: string): Promise<ClientProfile> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: PROFILE_SELECT });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateProfile(id: string, data: ProfileData): Promise<ClientProfile> {
    try {
      return await this.prisma.user.update({ where: { id }, data, select: PROFILE_SELECT });
    } catch (error) {
      const code = (error as { code?: string }).code;
      // nic is the only unique column this can write
      if (code === 'P2002') throw new ConflictException('NIC is already in use');
      if (code === 'P2025') throw new NotFoundException('User not found');
      throw error;
    }
  }
}
