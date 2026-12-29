import { Module } from '@nestjs/common';
import { AdminHealthModule } from './health/admin-health.module';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AuthModule } from '../auth/auth.module';
import { PetsModule } from '../pets/pets.module';
import { AdminPetsController } from './pets/admin-pets.controller';

@Module({
  imports: [AdminHealthModule, AuthModule, PetsModule],
  controllers: [AdminAuthController, AdminPetsController],
})
export class AdminModule {}
