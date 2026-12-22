import Redis from 'ioredis';

let redisClient: Redis | null = null;

export function getRedis(): Redis {
  if (!redisClient) {
    redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 3,
      enableReadyCheck: false,
      lazyConnect: true,
    });

    redisClient.on('error', (err) => {
      console.error('[Redis] Connection error:', err.message);
    });

    redisClient.on('connect', () => {
      console.log('[Redis] Connected');
    });
  }
  return redisClient;
}

export async function setRefreshToken(userId: string, token: string, ttlSeconds: number): Promise<void> {
  try {
    const redis = getRedis();
    await redis.setex(`refresh:${userId}:${token}`, ttlSeconds, userId);
  } catch (err) {
    if (process.env.NODE_ENV === 'production') throw err;
    console.warn('[Redis] setRefreshToken failed (Redis may be unavailable):', (err as Error).message);
  }
}

export async function validateRefreshToken(userId: string, token: string): Promise<boolean> {
  const redis = getRedis();
  const val = await redis.get(`refresh:${userId}:${token}`);
  return val === userId;
}

export async function deleteRefreshToken(userId: string, token: string): Promise<void> {
  try {
    const redis = getRedis();
    await redis.del(`refresh:${userId}:${token}`);
  } catch (err) {
    console.warn('[Redis] deleteRefreshToken failed (Redis may be unavailable):', (err as Error).message);
  }
}

export async function deleteAllUserTokens(userId: string): Promise<void> {
  const redis = getRedis();
  const keys = await redis.keys(`refresh:${userId}:*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  const redis = getRedis();
  await redis.setex(key, ttlSeconds, value);
}

export async function cacheGet(key: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(key);
}

export async function cacheDel(key: string): Promise<void> {
  const redis = getRedis();
  await redis.del(key);
}
