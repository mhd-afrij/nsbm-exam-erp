// Single place that reads environment variables. Fails fast when a required value is missing.
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const config = {
  databaseUrl: () => required('DATABASE_URL'),
  redisUrl: () => required('REDIS_URL'),
  sessionIdleMinutes: Number(process.env.SESSION_IDLE_MINUTES ?? 30),
  loginMaxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5),
  loginLockMinutes: Number(process.env.LOGIN_LOCK_MINUTES ?? 15),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 10),
};
