import Bull from 'bull';
import { getRedis } from '../lib/redis';

let codeReviewQueue: Bull.Queue | null = null;

export function getCodeReviewQueue(): Bull.Queue {
  if (!codeReviewQueue) {
    codeReviewQueue = new Bull('code-review', {
      redis: process.env.REDIS_URL || 'redis://localhost:6379',
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 50,
        removeOnFail: 20,
      },
    });

    codeReviewQueue.on('error', (err) => {
      console.error('[Queue] Error:', err.message);
    });

    codeReviewQueue.on('failed', (job, err) => {
      console.error(`[Queue] Job ${job.id} failed:`, err.message);
    });
  }
  return codeReviewQueue;
}

export interface CodeReviewJobData {
  reviewId: string;
  userId: string;
  zipBuffer: string; // base64 encoded
  userNotes: string;
  focusAreas: string[];
}

export async function enqueueCodeReview(data: CodeReviewJobData): Promise<string> {
  const queue = getCodeReviewQueue();
  const job = await queue.add(data, {
    jobId: data.reviewId,
  });
  return job.id as string;
}
