import { Injectable } from '@nestjs/common';
import { districts } from '@petlanka/types';
import type { AppSettings, UpdateSettingsBody } from '@petlanka/types';
import type { Setting } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const ID = 1;

/** In effect until a Super Admin saves for the first time. */
const DEFAULTS: AppSettings = {
  organisationName: 'PetLanka',
  supportEmail: '',
  supportPhone: '',
  officeHours: '',
  districts: districts.map((district) => district.name_en),
  fees: {
    ONE_YEAR: { sterilised: 1500, unsterilised: 2500 },
    // three years less 10%
    THREE_YEAR: { sterilised: 4050, unsterilised: 6750 },
  },
};

const toSettings = (row: Setting): AppSettings => ({
  organisationName: row.organisationName,
  supportEmail: row.supportEmail,
  supportPhone: row.supportPhone,
  officeHours: row.officeHours,
  districts: row.districts,
  fees: {
    ONE_YEAR: {
      sterilised: row.feeOneYearSterilised,
      unsterilised: row.feeOneYearUnsterilised,
    },
    THREE_YEAR: {
      sterilised: row.feeThreeYearSterilised,
      unsterilised: row.feeThreeYearUnsterilised,
    },
  },
});

export async function readSettings(prisma: PrismaService): Promise<AppSettings> {
  const row = await prisma.setting.findUnique({ where: { id: ID } });
  return row ? toSettings(row) : DEFAULTS;
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  get(): Promise<AppSettings> {
    return readSettings(this.prisma);
  }

  async save(adminId: string, { fees, ...rest }: UpdateSettingsBody): Promise<AppSettings> {
    const data = {
      ...rest,
      feeOneYearSterilised: fees.ONE_YEAR.sterilised,
      feeOneYearUnsterilised: fees.ONE_YEAR.unsterilised,
      feeThreeYearSterilised: fees.THREE_YEAR.sterilised,
      feeThreeYearUnsterilised: fees.THREE_YEAR.unsterilised,
      updatedById: adminId,
    };
    const row = await this.prisma.setting.upsert({
      where: { id: ID },
      create: { ...data, id: ID },
      update: data,
    });
    return toSettings(row);
  }
}
