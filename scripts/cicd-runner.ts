import { exec as execCallback } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(execCallback);

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface CommandResult {
  stdout: string;
  stderr: string;
}

export type CommandExecutor = (
  command: string,
  cwd: string
) => Promise<CommandResult>;

export interface StepResult {
  name: string;
  command: string;
  status: 'succeeded' | 'failed';
  durationMs: number;
  output: string;
  error?: string;
}

export interface PipelineRun {
  id: string;
  trigger: 'webhook' | 'manual';
  branch: string;
  status: RunStatus;
  queuedAt: string;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  steps: StepResult[];
  logs: string[];
  error?: string;
}

export interface RunnerConfig {
  branch: string;
  enableDeploy: boolean;
  cwd: string;
  maxHistory?: number;
  executor?: CommandExecutor;
}

export interface RunnerStatus {
  running: boolean;
  queueLength: number;
  queuedIds: string[];
  currentRun: PipelineRun | null;
  lastRun: PipelineRun | null;
  history: PipelineRun[];
}

interface QueuedJob {
  run: PipelineRun;
  resolve: (run: PipelineRun) => void;
}

const DEFAULT_MAX_HISTORY = 20;
const MAX_EXEC_BUFFER = 10 * 1024 * 1024;

/**
 * Default shell command executor using node:child_process.
 */
export async function defaultExecutor(
  command: string,
  cwd: string
): Promise<CommandResult> {
  const { stdout, stderr } = await execAsync(command, {
    cwd,
    maxBuffer: MAX_EXEC_BUFFER,
  });
  return { stdout: stdout ?? '', stderr: stderr ?? '' };
}

/**
 * Sequential CI/CD pipeline runner that queues triggers and prevents overlapping runs.
 */
export class PipelineRunner {
  private readonly branch: string;
  private readonly enableDeploy: boolean;
  private readonly cwd: string;
  private readonly maxHistory: number;
  private readonly executor: CommandExecutor;
  private readonly queue: QueuedJob[] = [];
  private readonly history: PipelineRun[] = [];
  private currentRun: PipelineRun | null = null;
  private lastRun: PipelineRun | null = null;
  private processing = false;
  private sequence = 0;

  constructor(config: RunnerConfig) {
    this.branch = config.branch;
    this.enableDeploy = config.enableDeploy;
    this.cwd = config.cwd;
    this.maxHistory = config.maxHistory ?? DEFAULT_MAX_HISTORY;
    this.executor = config.executor ?? defaultExecutor;
  }

  /**
   * Builds the ordered list of shell commands for a pipeline run.
   */
  public getPipelineSteps(): Array<{ name: string; command: string }> {
    const steps = [
      { name: 'git-pull', command: `git pull origin ${this.branch}` },
      { name: 'lint', command: 'npm run lint' },
      { name: 'test', command: 'npm test' },
      { name: 'build', command: 'npm run build' },
      { name: 'rules', command: 'npm run check:rules' },
    ];

    if (this.enableDeploy) {
      steps.push(
        { name: 'deploy-worker', command: 'npx wrangler deploy' },
        {
          name: 'deploy-rules',
          command: 'npx firebase-tools deploy --only firestore:rules,storage',
        }
      );
    }

    return steps;
  }

  /**
   * Enqueues a pipeline run and returns the queued run metadata plus completion promise.
   */
  public enqueue(trigger: 'webhook' | 'manual', branch = this.branch): {
    run: PipelineRun;
    completion: Promise<PipelineRun>;
  } {
    this.sequence += 1;
    const run: PipelineRun = {
      id: `run-${Date.now()}-${this.sequence}`,
      trigger,
      branch,
      status: 'queued',
      queuedAt: new Date().toISOString(),
      steps: [],
      logs: [`[${new Date().toISOString()}] Enqueued (${trigger}) for branch ${branch}`],
    };

    const completion = new Promise<PipelineRun>((resolve) => {
      this.queue.push({ run, resolve });
    });

    void this.processQueue();
    return { run, completion };
  }

  /**
   * Returns a snapshot of current runner state, queue, and recent run history.
   */
  public getStatus(): RunnerStatus {
    return {
      running: this.processing,
      queueLength: this.queue.length,
      queuedIds: this.queue.map((item) => item.run.id),
      currentRun: this.currentRun,
      lastRun: this.lastRun,
      history: [...this.history],
    };
  }

  /**
   * Drains the queue sequentially so only one pipeline executes at a time.
   */
  private async processQueue(): Promise<void> {
    if (this.processing) {
      return;
    }

    this.processing = true;
    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift();
        if (!job) {
          continue;
        }
        const finished = await this.executeRun(job.run);
        job.resolve(finished);
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * Executes all configured pipeline steps for a single run, stopping on first failure.
   */
  private async executeRun(run: PipelineRun): Promise<PipelineRun> {
    const startMs = Date.now();
    run.status = 'running';
    run.startedAt = new Date(startMs).toISOString();
    this.currentRun = run;
    run.logs.push(`[${run.startedAt}] Starting pipeline run ${run.id}`);

    for (const step of this.getPipelineSteps()) {
      const stepStart = Date.now();
      run.logs.push(`[${new Date(stepStart).toISOString()}] Running ${step.name}: ${step.command}`);
      try {
        const result = await this.executor(step.command, this.cwd);
        const output = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
        run.steps.push({
          name: step.name,
          command: step.command,
          status: 'succeeded',
          durationMs: Date.now() - stepStart,
          output,
        });
        run.logs.push(`[${new Date().toISOString()}] Step ${step.name} succeeded`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        run.steps.push({
          name: step.name,
          command: step.command,
          status: 'failed',
          durationMs: Date.now() - stepStart,
          output: '',
          error: message,
        });
        run.status = 'failed';
        run.error = `Step "${step.name}" failed: ${message}`;
        run.logs.push(`[${new Date().toISOString()}] ${run.error}`);
        break;
      }
    }

    if (run.status === 'running') {
      run.status = 'succeeded';
      run.logs.push(`[${new Date().toISOString()}] Pipeline run ${run.id} succeeded`);
    }

    const endMs = Date.now();
    run.finishedAt = new Date(endMs).toISOString();
    run.durationMs = endMs - startMs;
    this.currentRun = null;
    this.lastRun = run;
    this.history.unshift(run);
    if (this.history.length > this.maxHistory) {
      this.history.length = this.maxHistory;
    }

    return run;
  }
}
