import { Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const redis = new Redis({ host: 'localhost', port: 6379 });
const connection = { host: 'localhost', port: 6379 };
const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24;
const worker = new Worker(
  'events',
  async (job: Job) => {
    const { eventId, type, payload } = job.data;
    const key = `event:${eventId}`;
    const claimed = await redis.set(key, 'processing', 'EX', IDEMPOTENCY_TTL_SECONDS, 'NX');
    if (claimed === null) {
      await redis.incr('stats:deduplicated');
      console.log(`Duplicate event ${eventId} — skipping`);
      return { status: 'duplicate' };
    }
    try {
        await new Promise((r) => setTimeout(r, 200));
        if (payload.simulateCrash) {
  throw new Error('Simulated crash during processing');
}

await prisma.processedEvent.create({
  data: { id: eventId, type, payload, status: 'completed' },
});

      await prisma.processedEvent.create({
        data: { id: eventId, type, payload, status: 'completed' },
      });

      await redis.set(key, 'completed', 'EX', IDEMPOTENCY_TTL_SECONDS);
      await redis.incr('stats:processed');
      console.log(`Processed event ${eventId}`);
      return { status: 'processed' };
      }  catch (err: any) {
  if (err.code === 'P2002') {
    console.log(`Event ${eventId} already exists in Postgres — treating as duplicate`);
    await redis.set(key, 'completed', 'EX', IDEMPOTENCY_TTL_SECONDS);
    return { status: 'duplicate-caught-by-db' };
  }

  await redis.del(key);
  console.error(`Failed ${eventId}, releasing claim`, err);
  throw err;
}
  },
  { connection }
);

console.log('Worker listening for events...');