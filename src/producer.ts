import express from "express";
import {Queue} from "bullmq";
import { v4 as uuidv4 } from "uuid";
import { Redis } from 'ioredis';

const app = express();
app.use(express.json());

const redis = new Redis({ host: 'localhost', port: 6379 });
const connection = { host : 'localhost', port : 6379 };
const eventQueue = new Queue('events', { connection });
//
app.post('/events', async (req, res) => {
    const eventId = req.body.eventId ?? uuidv4(); // Use provided eventId or generate a new one
    const type = req.body.type ?? 'order.created';
    const payload = req.body.payload ?? { };

   await eventQueue.add(type, { eventId, type, payload }, { attempts: 1 });
    await redis.incr('stats:received');
    res.status(202).json({ eventId, status: 'queued' });
});
app.get('/stats', async (_req, res) => {
  const [received, processed, deduplicated] = await Promise.all([
    redis.get('stats:received'),
    redis.get('stats:processed'),
    redis.get('stats:deduplicated'),
  ]);

  res.json({
    received: Number(received ?? 0),
    processed: Number(processed ?? 0),
    deduplicated: Number(deduplicated ?? 0),
  });
});
app.listen(3000, () => {
  console.log('Producer API listening on http://localhost:3000');
});