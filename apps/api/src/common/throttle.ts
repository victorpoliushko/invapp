import { Injectable } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

const MINUTE = 60_000;

// Limits are counted per route and per caller. This applies to every route
// unless one of the decorators below overrides it.
export const DEFAULT_LIMIT = { ttl: MINUTE, limit: 120 };

// Brute-force targets (keyed by IP, since the caller isn't signed in).
export const LoginThrottle = () => Throttle({ default: { ttl: MINUTE, limit: 10, blockDuration: 5 * MINUTE } });
export const SignupThrottle = () => Throttle({ default: { ttl: 60 * MINUTE, limit: 5 } });
export const EmailThrottle = () => Throttle({ default: { ttl: 15 * MINUTE, limit: 5 } });
export const TokenThrottle = () => Throttle({ default: { ttl: MINUTE, limit: 10 } });
// Refresh runs before the user is known, so it's per IP; households/offices share one.
export const RefreshThrottle = () => Throttle({ default: { ttl: MINUTE, limit: 60 } });

// Endpoints that can reach Finnhub/CoinGecko. Prices are cached per ticker,
// so this only stops someone from cycling through thousands of tickers.
export const PriceThrottle = () => Throttle({ default: { ttl: MINUTE, limit: 240 } });
export const SearchThrottle = () => Throttle({ default: { ttl: MINUTE, limit: 30 } });

// Registered after the JWT guard so signed-in requests are limited per user
// (shared office/mobile-carrier IPs don't share a bucket); public routes fall back to IP.
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    if (req.user?.id) return `user:${req.user.id}`;
    return `ip:${req.ip}`;
  }
}
