import { randomUUID } from 'crypto';
import * as net from 'net';
import { PrismaClient } from '@prisma/client';

const DATABASE_URL = process.env.DATABASE_URL;
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

function parseRedisTarget(url: string): { host: string; port: number } {
  const parsed = new URL(url);
  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number(parsed.port) : 6379,
  };
}

function pingRedis(host: string, port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port, timeout: 5000 }, () => {
      socket.write('PING\r\n');
    });
    socket.on('data', (chunk) => {
      socket.end();
      resolve(chunk.toString().trim());
    });
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error(`Redis connection timed out at ${host}:${port}`));
    });
    socket.on('error', reject);
  });
}

describe('Integration: PostgreSQL (Prisma) & Redis', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    if (!DATABASE_URL) {
      throw new Error('DATABASE_URL must be set to run integration tests');
    }
    prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('connects to PostgreSQL and executes a simple query', async () => {
    const rows = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
    expect(rows[0]?.ok).toBe(1);
  });

  it('exposes seeded faculties and system settings tables', async () => {
    const faculties = await prisma.faculty.findMany({
      where: { deletedAt: null },
      select: { code: true, name: true },
    });
    expect(faculties.length).toBeGreaterThanOrEqual(1);

    const settingCount = await prisma.systemSetting.count();
    expect(settingCount).toBeGreaterThanOrEqual(0);
  });

  it('rolls back failed transactions cleanly without leaving partial state', async () => {
    const probeKey = `ci_rollback_probe_${Date.now()}`;
    const entityId = randomUUID();
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.auditLog.create({
          data: {
            action: probeKey,
            entityType: 'SYSTEM_TEST',
            entityId,
            after: { probe: true },
          },
        });
        throw new Error('FORCE_ROLLBACK');
      }),
    ).rejects.toThrow('FORCE_ROLLBACK');

    const persisted = await prisma.auditLog.findFirst({
      where: { action: probeKey },
    });
    expect(persisted).toBeNull();
  });

  it('connects to Redis and responds with PONG', async () => {
    const { host, port } = parseRedisTarget(REDIS_URL);
    const reply = await pingRedis(host, port);
    expect(reply).toContain('PONG');
  });
});
