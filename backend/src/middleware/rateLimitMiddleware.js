import { Redis } from "@upstash/redis";

let redis = null;

// Initialize Redis only if env vars exist
if (
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
) {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} else {
  console.warn("[RateLimit] Redis not configured. Skipping rate limiting.");
}

/**
 * Rate limit middleware
 * @param {string} keyPrefix - Unique prefix for route (e.g., "login")
 * @param {number} limit - Max requests allowed in time window
 * @param {number} windowSeconds - Time window in seconds
 */
export function rateLimit(keyPrefix, limit, windowSeconds) {
  return async (req, res, next) => {
    // If no Redis configured → skip
    if (!redis) {
      return next();
    }

    try {
      const ip =
        req.ip ||
        req.headers["x-forwarded-for"] ||
        req.connection.remoteAddress;

      const key = `${keyPrefix}:${ip}`;

      // Increment request count
      const requests = await redis.incr(key);

      if (requests === 1) {
        // First request — set expiration
        await redis.expire(key, windowSeconds);
      }

      if (requests > limit) {
        return res.status(429).json({
          error: "Too many requests. Please try again later.",
        });
      }

      next();
    } catch (err) {
      console.error("Rate limit error:", err);
      // Fail open — don't block user if Redis fails
      next();
    }
  };
}
