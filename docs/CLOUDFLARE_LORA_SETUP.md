# Connecting Your Trained Gemma 2B LoRA Adapter to CrestFlow Guide

CrestFlow's onboarding chatbot (`POST /api/onboarding-chat`) now routes requests to your **Cloudflare Workers AI LoRA** adapter first, passing the full screen-aware CrestFlow system prompt and multi-turn chat history, with automatic fallback to **Gemini** (`gemini-4-hydrogen` -> `gemini-3.1-flash-lite`) whenever Workers AI is unconfigured, unavailable, or returns an error.

---

## 1. Download Your LoRA Files (If Hosted on Hugging Face)

Cloudflare Workers AI requires two files inside a single local folder:
- `adapter_config.json` (must include `"model_type": "gemma"`)
- `adapter_model.safetensors` (unquantized weights, under 300 MB)

If your weights are on Hugging Face:
```bash
huggingface-cli download <your-hf-username>/<your-lora-repo> \
  adapter_config.json adapter_model.safetensors \
  --local-dir ./lora-adapter
```

---

## 2. Validate & Upload to Cloudflare Workers AI

The upload script automatically strips extra **PEFT `0.22.0` / Unsloth** fields (such as `auto_mapping.unsloth_fixed`, `alora_invocation_tokens`, `ensure_weight_tying`, `qalora_group_size`, `velora_config`, etc.) into a temporary staging folder before uploading, leaving your original local `adapter_config.json` untouched.

Run a dry-run check first to inspect the cleaned config preview:
```bash
npm run lora:upload -- --dir ./lora-adapter --name crestflow-gemma-guide --dry-run
```

Then upload to your Cloudflare account (make sure `npx wrangler login` is authenticated):
```bash
npm run lora:upload -- --dir ./lora-adapter --name crestflow-gemma-guide
```

> **Gemma Chat Template Compatibility**: For Gemma base models, CrestFlow automatically folds the screen-aware system prompt into the first `user` turn and maintains strictly alternating `user` / `assistant` messages to match `google/gemma-2b-it`'s standard tokenizer template.

---

## 3. Activate in Production & Beta Workers

1. Update `"CLOUDFLARE_AI_LORA_ID"` in `wrangler.jsonc` (for default production and/or `env.beta`) to the fine-tune name/ID you uploaded (e.g., `"crestflow-gemma-guide"`), **or** set it via Wrangler secret:
   ```bash
   npx wrangler secret put CLOUDFLARE_AI_LORA_ID
   ```
2. Deploy:
   ```bash
   npm run deploy
   # or for beta:
   npm run deploy:beta
   ```

> **Optional Raw Gemma Template Mode**: If your adapter was trained with raw `<start_of_turn>` prompts and responds better with Cloudflare's default chat template disabled, set `CLOUDFLARE_AI_LORA_RAW=true` in `wrangler.jsonc` or `.env.local`.

---

## 4. Test Locally in Express Preview (Optional)

Add these server-side variables to `.env.local` (never prefix with `VITE_`):
```env
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_API_TOKEN=your_workers_ai_api_token
CLOUDFLARE_AI_LORA_ID=crestflow-gemma-guide
CLOUDFLARE_AI_LORA_BASE_MODEL=@cf/google/gemma-2b-it-lora
```

When omitted locally, `/api/onboarding-chat` automatically falls back to `GEMINI_API_KEY`.

---

## Important Note on `@cf/google/gemma-2b-it-lora` Deprecation

Cloudflare Workers AI deprecated `@cf/google/gemma-2b-it-lora` on **November 20, 2026** (requests to retired LoRA base models can fail with HTTP `410 Gone` / error code `5028`).
- CrestFlow automatically detects HTTP `410` / `5028` and falls back seamlessly to Gemini so users never see an error.
- If you retrain or adapt your LoRA onto another active Cloudflare Workers AI LoRA base model, simply set `CLOUDFLARE_AI_LORA_BASE_MODEL` to that model ID—no code changes required.
