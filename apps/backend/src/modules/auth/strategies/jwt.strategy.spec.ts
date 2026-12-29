import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '@petlanka/types';
import { JwtStrategy } from './jwt.strategy';

// Nest's mixin normally supplies passport-jwt's verify callback; it is stubbed here.
jest.mock('passport-jwt', () => ({
  ExtractJwt: { fromAuthHeaderAsBearerToken: jest.fn() },
  Strategy: class {},
}));

describe('JwtStrategy', () => {
  const strategy = new JwtStrategy({ getOrThrow: () => 'test-secret' } as unknown as ConfigService);

  it('accepts an access token', () => {
    expect(strategy.validate({ sub: 'u1', type: 'client', use: 'access' })).toMatchObject({
      id: 'u1',
      type: 'client',
    });
  });

  it.each([
    { sub: 'u1', type: 'client', use: 'refresh' },
    { sub: 'a1', type: 'admin', use: 'refresh' },
    { sub: 'u1', type: 'client' },
    { type: 'client', use: 'access' },
  ])('rejects %p', (payload) => {
    expect(() => strategy.validate(payload as JwtPayload)).toThrow(UnauthorizedException);
  });
});
