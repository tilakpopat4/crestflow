/**
 * Pre-flight validator, PEFT 0.22.0 / Unsloth config sanitizer, and Wrangler uploader
 * for Cloudflare Workers AI LoRA adapters.
 *
 * Usage:
 *   npm run lora:upload -- --dir ./lora-adapter --name crestflow-gemma-guide --dry-run
 *   npm run lora:upload -- --dir ./lora-adapter --name crestflow-gemma-guide
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEFAULT_WORKERS_AI_LORA_BASE_MODEL } from '../src/shared/workersAiLora';

export const MAX_LORA_ADAPTER_BYTES = 300 * 1024 * 1024;
const SUPPORTED_MODEL_TYPES = new Set(['gemma', 'mistral', 'llama']);
const SAFE_LORA_NAME_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;
const SAFE_BASE_MODEL_PATTERN = /^@(?:cf|hf)\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;

/** Allowlisted PEFT adapter_config.json keys supported by Cloudflare Workers AI LoRA loader. */
const CLOUDFLARE_ALLOWED_PEFT_KEYS = [
  'alpha_pattern',
  'base_model_name_or_path',
  'bias',
  'fan_in_fan_out',
  'inference_mode',
  'init_lora_weights',
  'lora_alpha',
  'lora_dropout',
  'model_type',
  'modules_to_save',
  'peft_type',
  'r',
  'rank_pattern',
  'target_modules',
  'task_type',
] as const;

export interface LoraValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  resolvedDir: string;
  weightsBytes: number;
  modelType?: string;
  rank?: number;
  rawConfig?: Record<string, unknown>;
}

export interface SanitizedPeftConfigResult {
  sanitized: Record<string, unknown>;
  removedKeys: string[];
}

/**
 * Strips extra PEFT 0.22.0 / Unsloth keys and normalizes auto_mapping to null
 * so Cloudflare Workers AI's LoRA parser loads the adapter cleanly.
 */
export function sanitizePeftAdapterConfig(
  rawConfig: Record<string, unknown>,
  patchModelType?: string
): SanitizedPeftConfigResult {
  const allowedSet = new Set<string>(CLOUDFLARE_ALLOWED_PEFT_KEYS);
  const sanitized: Record<string, unknown> = { auto_mapping: null };
  const removedKeys: string[] = [];

  for (const key of Object.keys(rawConfig)) {
    if (key === 'auto_mapping') {
      if (rawConfig.auto_mapping !== null) {
        removedKeys.push('auto_mapping (normalized to null)');
      }
      continue;
    }
    if (!allowedSet.has(key)) {
      removedKeys.push(key);
    }
  }

  for (const key of CLOUDFLARE_ALLOWED_PEFT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(rawConfig, key) && rawConfig[key] !== undefined) {
      sanitized[key] = rawConfig[key];
    }
  }

  if (patchModelType) {
    sanitized.model_type = patchModelType;
  }

  return { sanitized, removedKeys };
}

/**
 * Creates a non-destructive temporary staging folder with a sanitized adapter_config.json
 * and linked/copied adapter_model.safetensors for Wrangler upload.
 */
export function createSanitizedUploadStagingDir(
  sourceDir: string,
  sanitizedConfig: Record<string, unknown>
): string {
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crestflow-lora-stage-'));
  const stagedConfigPath = path.join(stagingDir, 'adapter_config.json');
  const sourceWeightsPath = path.join(path.resolve(sourceDir), 'adapter_model.safetensors');
  const stagedWeightsPath = path.join(stagingDir, 'adapter_model.safetensors');

  fs.writeFileSync(stagedConfigPath, `${JSON.stringify(sanitizedConfig, null, 2)}\n`, 'utf-8');
  try {
    fs.linkSync(sourceWeightsPath, stagedWeightsPath);
  } catch {
    fs.copyFileSync(sourceWeightsPath, stagedWeightsPath);
  }
  return stagingDir;
}

/**
 * Validates that a local directory contains valid Cloudflare Workers AI LoRA adapter files.
 */
export function validateLoraAdapterDir(
  folderPath: string,
  patchModelType?: string
): LoraValidationResult {
  const resolvedDir = path.resolve(folderPath);
  const errors: string[] = [];
  const warnings: string[] = [];
  let weightsBytes = 0;
  let modelType: string | undefined;
  let rank: number | undefined;
  let rawConfig: Record<string, unknown> | undefined;

  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    return {
      valid: false,
      errors: [`Adapter directory not found: ${resolvedDir}`],
      warnings,
      resolvedDir,
      weightsBytes,
    };
  }

  const configPath = path.join(resolvedDir, 'adapter_config.json');
  const weightsPath = path.join(resolvedDir, 'adapter_model.safetensors');

  if (!fs.existsSync(configPath)) {
    errors.push('Missing required file: adapter_config.json');
  } else {
    try {
      rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as Record<string, unknown>;
      const effectiveModelType = patchModelType || rawConfig.model_type;
      modelType = typeof effectiveModelType === 'string' ? effectiveModelType.trim() : undefined;
      rank = typeof rawConfig.r === 'number' ? rawConfig.r : undefined;

      if (!modelType) {
        errors.push('adapter_config.json is missing "model_type" (set "model_type": "gemma" for Gemma 2B LoRA).');
      } else if (!SUPPORTED_MODEL_TYPES.has(modelType)) {
        errors.push(`Unsupported model_type "${modelType}". Expected one of: gemma, mistral, llama.`);
      }

      if (typeof rank === 'number' && rank > 32) {
        errors.push(`LoRA rank r=${rank} exceeds Cloudflare Workers AI limit (r <= 32, recommended r <= 8).`);
      } else if (typeof rank === 'number' && rank > 8) {
        warnings.push(`LoRA rank r=${rank} is above the standard r <= 8 baseline; verify account support during upload.`);
      }
    } catch (err) {
      errors.push(`Invalid JSON in adapter_config.json: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (!fs.existsSync(weightsPath)) {
    errors.push('Missing required file: adapter_model.safetensors');
  } else {
    weightsBytes = fs.statSync(weightsPath).size;
    if (weightsBytes <= 0) {
      errors.push('adapter_model.safetensors is empty.');
    } else if (weightsBytes > MAX_LORA_ADAPTER_BYTES) {
      const mb = (weightsBytes / (1024 * 1024)).toFixed(1);
      errors.push(`adapter_model.safetensors is ${mb} MB, exceeding Cloudflare Workers AI's 300 MB limit.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    resolvedDir,
    weightsBytes,
    modelType,
    rank,
    rawConfig,
  };
}

/**
 * Parses CLI flags cleanly without external dependencies.
 */
function parseArgs(argv: string[]): {
  dir: string;
  name: string;
  baseModel: string;
  dryRun: boolean;
  patchModelType: string;
} {
  const getFlag = (flag: string): string => {
    const idx = argv.indexOf(flag);
    return idx !== -1 && argv[idx + 1] ? argv[idx + 1] : '';
  };

  return {
    dir: getFlag('--dir'),
    name: getFlag('--name') || 'crestflow-gemma-guide',
    baseModel: getFlag('--model') || DEFAULT_WORKERS_AI_LORA_BASE_MODEL,
    dryRun: argv.includes('--dry-run'),
    patchModelType: getFlag('--patch-model-type'),
  };
}

/**
 * CLI entrypoint that validates adapter files, auto-cleans PEFT 0.22.0 / Unsloth fields
 * into a temporary staging folder, and invokes Wrangler fine-tune upload.
 */
function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error('Usage: npm run lora:upload -- --dir <adapter-folder> --name <finetune-name> [--model @cf/google/gemma-2b-it-lora] [--patch-model-type gemma] [--dry-run]');
    process.exit(1);
  }

  if (!SAFE_LORA_NAME_PATTERN.test(args.name)) {
    console.error(`Invalid --name "${args.name}". Use 2-64 letters, numbers, dots, hyphens, or underscores.`);
    process.exit(1);
  }

  if (!SAFE_BASE_MODEL_PATTERN.test(args.baseModel)) {
    console.error(`Invalid --model "${args.baseModel}". Expected format like @cf/google/gemma-2b-it-lora.`);
    process.exit(1);
  }

  if (args.patchModelType && !SUPPORTED_MODEL_TYPES.has(args.patchModelType)) {
    console.error(`Invalid --patch-model-type "${args.patchModelType}". Expected gemma, mistral, or llama.`);
    process.exit(1);
  }

  const check = validateLoraAdapterDir(args.dir, args.patchModelType || undefined);
  for (const warning of check.warnings) {
    console.warn(`[Warning] ${warning}`);
  }
  if (!check.valid || !check.rawConfig) {
    console.error('LoRA adapter pre-flight checks failed:');
    for (const err of check.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const { sanitized, removedKeys } = sanitizePeftAdapterConfig(check.rawConfig, args.patchModelType || undefined);
  const sizeMb = (check.weightsBytes / (1024 * 1024)).toFixed(2);
  console.log(`Verified adapter in ${check.resolvedDir} (model_type=${check.modelType}, rank=${check.rank ?? 'n/a'}, weights=${sizeMb} MB).`);
  if (removedKeys.length > 0) {
    console.log(`Auto-cleaning ${removedKeys.length} unsupported PEFT/Unsloth keys in temporary upload staging: ${removedKeys.join(', ')}`);
  }

  if (args.dryRun) {
    console.log('\nCleaned adapter_config.json preview (original local file stays untouched):');
    console.log(JSON.stringify(sanitized, null, 2));
    console.log(`\nCommand: npx wrangler ai finetune create ${args.baseModel} ${args.name} <staged-dir>`);
    console.log('\nDry run complete. Re-run without --dry-run to upload to Cloudflare Workers AI.');
    return;
  }

  const stagingDir = createSanitizedUploadStagingDir(check.resolvedDir, sanitized);
  try {
    const wranglerArgs = ['wrangler', 'ai', 'finetune', 'create', args.baseModel, args.name, stagingDir];
    console.log(`Uploading sanitized staging folder via: npx ${wranglerArgs.join(' ')}`);
    const result = spawnSync('npx', wranglerArgs, { stdio: 'inherit', shell: false });
    if (result.status !== 0) {
      console.error('\nCloudflare Workers AI upload failed. If you received HTTP 410 / code 5028, Cloudflare has retired @cf/google/gemma-2b-it-lora; the chatbot will stay on Gemini fallback until you point CLOUDFLARE_AI_LORA_BASE_MODEL to an active Workers AI LoRA base model.');
      process.exit(result.status ?? 1);
    }
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }

  console.log('\nUpload complete. Next steps to activate your LoRA in CrestFlow:');
  console.log(`  1. Set "CLOUDFLARE_AI_LORA_ID": "${args.name}" in wrangler.jsonc (or run: npx wrangler secret put CLOUDFLARE_AI_LORA_ID)`);
  console.log(`  2. Deploy Worker: npm run deploy  (or npm run deploy:beta)`);
  console.log(`  3. Optional local preview: set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, and CLOUDFLARE_AI_LORA_ID=${args.name} in .env.local`);
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
