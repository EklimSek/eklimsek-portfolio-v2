import { Redis } from '@upstash/redis';

let redis: Redis | null | undefined;

/** Shared Upstash client, or null when the env vars aren't set (e.g. local dev). */
export function getRedis(): Redis | null {
  if (redis === undefined) {
    redis =
      process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
        ? Redis.fromEnv()
        : null;
  }
  return redis;
}
