import { PrismaService } from '../prisma/prisma.service';

// Plain object mock — cast to PrismaService avoids satisfies-type-check complexity
// while still giving tests a typed handle to configure mocks.
const mock = {
  $queryRaw: jest.fn(),
  user: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  },
  admin: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  otpCode: {
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    count: jest.fn(),
    deleteMany: jest.fn(),
  },
  pet: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    updateMany: jest.fn(),
  },
  application: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
    updateMany: jest.fn(),
    groupBy: jest.fn(),
    aggregate: jest.fn(),
  },
  applicationDocument: {
    findFirst: jest.fn(),
    createMany: jest.fn(),
  },
  infoRequest: {
    create: jest.fn(),
    updateMany: jest.fn(),
  },
  notification: {
    createMany: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    updateMany: jest.fn(),
  },
  auditLog: {
    create: jest.fn(),
  },
  setting: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  refreshToken: {
    create: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
  },
};

// $transaction added separately to avoid circular self-reference TS error
export const prismaMock = Object.assign(mock, {
  $transaction: jest.fn((arg: ((p: typeof mock) => unknown) | Promise<unknown>[]) =>
    Array.isArray(arg) ? Promise.all(arg) : arg(mock),
  ),
});

export const prismaMockProvider = {
  provide: PrismaService,
  useValue: prismaMock as unknown as PrismaService,
};
