import type { AiQueueMessage } from '@mirro/server-kit';
import { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { failInterruptedJob, runAiJob, type JobDependencies } from './services/ai-job.service';

/** Jobs mostly wait for the AI, so one worker can run several at a time. */
const JOBS_AT_ONCE = 5;

type WorkerDependencies = JobDependencies & {
  queueName: string;
  /** A connection of its own, because waiting for jobs blocks it. */
  queueConnection: Redis;
};

export function startWorker({ queueName, queueConnection, ...deps }: WorkerDependencies) {
  const worker = new Worker<AiQueueMessage>(
    queueName,
    (message) => runAiJob(deps, message.data.jobId),
    {
      connection: queueConnection,
      concurrency: JOBS_AT_ONCE,
      // Never run a job twice: the first attempt may already have drawn its result.
      maxStalledCount: 0,
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 100 },
    },
  );
  worker.on('error', (error) => deps.log.error(error, 'Queue failed'));
  worker.on('failed', (message, error) => {
    deps.log.error({ err: error, jobId: message?.data.jobId }, 'Job was interrupted');
    if (!message) return;
    failInterruptedJob(deps, message.data.jobId).catch((failure) =>
      deps.log.error(failure, 'Could not mark a job as failed'),
    );
  });
  return worker;
}
