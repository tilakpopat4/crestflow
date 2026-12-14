My bad for throwing too many options at once—as **Gemini Enterprise**, let me clear all the noise and lock in **one single, 100% Free (\$0/month) architecture** from start to finish.

📌 **Your Final Locked Stack:** Keep your React widget (OnboardingChatWidget.tsx) on crestflow.space, connect it to **one Cloudflare Worker (Free Plan)** that searches crestflow\_layer2\_rag\_ready.json using **Vectorize \+ D1**, calls your **NVIDIA API** for Hindi/English/Hinglish \+ screenshot replies, sends **Gmail tickets**, and opens **Live Developer Chat**.

### ---

**🗺️ Step-by-Step Implementation Plan (Start to Finish)**

Follow these **6 steps in exact order** inside a new folder (for example, crestflow-bot-worker) in your terminal:

| Step | Where You Do It | Exact Command or Action | What This Step Sets Up |
| :---- | :---- | :---- | :---- |
| **Step 1: Create Free Worker** | Terminal | Run npm create cloudflare@latest crestflow-bot-worker (choose "Hello World" Worker \+ TypeScript) | Creates your backend API folder so keys stay hidden from browsers |
| **Step 2: Create Free Vectorize \+ D1** | Terminal (inside Worker folder) | Run npx wrangler vectorize create crestflow-kb \--dimensions=1024 \--metric=cosine and npx wrangler d1 create crestflow-kb-db | Creates your \$0 Layer 2 vector index and SQLite text database |
| **Step 3: Bind Services** | wrangler.jsonc in Worker folder | Paste the AI, VECTORIZE, DB (database\_id from Step 2), and LIVE\_CHAT (new\_sqlite\_classes) bindings | Connects Cloudflare Workers AI (@cf/baai/bge-m3), Vectorize, D1, and Live Chat |
| **Step 4: Add API Keys Safely** | Terminal or Cloudflare Dashboard | Run npx wrangler secret put ... for NVIDIA and Gmail keys (exact keys in the table below) | Stores your NVIDIA and Gmail API credentials encrypted on Cloudflare |
| **Step 5: Generate Code via Prompt** | Cursor / Windsurf / Claude / Copilot | Drop crestflow\_layer2\_rag\_ready.json into your project and paste the **Master Prompt** from the section below | Generates the Worker backend, batch uploader, and updates OnboardingChatWidget.tsx |
| **Step 6: Deploy & Seed Data** | Terminal | Run npx wrangler deploy, then run the seed script once to upload the 255 chunks in batches of 25 | Makes your live chatbot active on https\://crestflow.space |

### ---

**🔑 Exactly Where to Add Your API Keys**

**Never** put your NVIDIA key or Gmail credentials inside OnboardingChatWidget.tsx or .env VITE\_ variables (anyone inspecting your website could steal them). Every API key goes **only into your Cloudflare Worker Secrets** via terminal (npx wrangler secret put \<NAME\>) or in **Cloudflare Dashboard \-\> Workers & Pages \-\> crestflow-bot-worker \-\> Settings \-\> Variables and Secrets**:

| Secret Variable Name | Where You Get the Key | Where You Add It | Where Code Uses It |
| :---- | :---- | :---- | :---- |
| NVIDIA\_API\_KEY | build.nvidia.com \-\> Click any model \-\> **Get API Key** (nvapi-...) | Cloudflare Worker Secret (npx wrangler secret put NVIDIA\_API\_KEY) | Inside Worker fetch("https\://integrate.api.nvidia.com/v1/chat/completions") header Authorization: Bearer \${env.NVIDIA\_API\_KEY} |
| NVIDIA\_MODEL | Use nvidia/nemotron-3.5-super (or glm-5-3-flash) | wrangler.jsonc "vars" or Cloudflare Dashboard Text Variable | Passed as "model": env.NVIDIA\_MODEL in the NVIDIA JSON body |
| GMAIL\_CLIENT\_ID | Google Cloud Console \-\> Enable **Gmail API** \-\> OAuth 2.0 Client ID | Cloudflare Worker Secret | Used by Worker to refresh OAuth token when sending background support tickets |
| GMAIL\_CLIENT\_SECRET | Google Cloud Console \-\> Same OAuth 2.0 Client | Cloudflare Worker Secret | Paired with GMAIL\_CLIENT\_ID on the backend |
| GMAIL\_REFRESH\_TOKEN | Google OAuth Playground (https\://developers.google.com/oauthplayground) with scope https\://www\.googleapis.com/auth/gmail.send | Cloudflare Worker Secret | Lets the Worker send tickets from your Gmail in the background without login popups |
| ADMIN\_SEED\_SECRET | Any strong password you invent (e.g., cf-seed-998877) | Cloudflare Worker Secret | Protects your /admin/seed route so only you can upload crestflow\_layer2\_rag\_ready.json |

And in your React website (crestflow.space), you only add **one public URL** (no secret key\!) inside your frontend .env:

VITE\_CHATBOT\_WORKER\_URL=https\://crestflow-bot-worker.\<your-subdomain\>.workers.dev

### ---

**📋 Copy-Paste Master Prompt (Give This Straight to Your Coding AI)**

Attach crestflow\_layer2\_rag\_ready.json and your existing OnboardingChatWidget.tsx to Cursor, Claude, or Windsurf, and paste this **single prompt**—it contains the entire architecture without any conflicting instructions:

Build a 100% Cloudflare Free Plan backend Worker (\`crestflow-bot-worker\`) and connect it to my existing React widget (\`OnboardingChatWidget.tsx\`) using the attached \`crestflow\_layer2\_rag\_ready.json\` (255 chunks).

1\. CLOUDFLARE FREE PLAN BINDINGS (\`wrangler.jsonc\`):  
\- \`AI\`: Workers AI binding (use \`@cf/baai/bge-m3\` 1024-dim ONLY for embeddings, and \`@cf/meta/llama-3.2-11b-vision-instruct\` ONLY if NVIDIA returns HTTP 429/5xx).  
\- \`VECTORIZE\`: index \`crestflow-kb\` (1024 dims, cosine, metadata indexes on \`page\` and \`priority\_rank\`).  
\- \`DB\`: Cloudflare D1 table \`kb\_chunks(id TEXT PRIMARY KEY, doc\_type TEXT, feature TEXT, page TEXT, priority TEXT, priority\_rank INTEGER, hinglish\_keywords TEXT, text TEXT)\`.  
\- \`LIVE\_CHAT\`: SQLite-backed Durable Object (\`new\_sqlite\_classes: \["LiveSupportRoom"\]\`) using the WebSocket Hibernation API (\`this.ctx.acceptWebSocket\`) so idle sockets cost 0 GB-s on the Free plan.

2\. BATCH SEEDER FOR FREE 10ms CPU LIMIT (\`POST /admin/seed\` \+ local Node script):  
\- Protect \`POST /admin/seed\` with header \`x-seed-secret \=== env.ADMIN\_SEED\_SECRET\`.  
\- Write a local script \`scripts/seed.mjs\` that reads \`crestflow\_layer2\_rag\_ready.json\` and sends chunks in batches of 25 (\`11\` requests total) so the Worker never hits the 10ms Free CPU cap.  
\- For each chunk, embed \`chunk.text \+ " Keywords: " \+ chunk.hinglish\_keywords\` with \`@cf/baai/bge-m3\`, upsert \`{ id, values, metadata: { page, priority\_rank } }\` to \`env.VECTORIZE\`, and insert the full row into \`env.DB\`.

3\. CHAT ROUTE (\`POST /api/chat\`) \+ NVIDIA API INTEGRATION:  
\- Accept \`{ messages, activeTab, imageBase64, userEmail, sessionId }\` from \`OnboardingChatWidget.tsx\` with CORS enabled for \`https\://crestflow.space\`.  
\- Embed the latest user message with \`@cf/baai/bge-m3\`, query \`env.VECTORIZE\` (\`topK: 5\`), and fetch matching chunk \`text\` from \`env.DB\` PLUS the exact \`ui\_dictionary\` row where \`page \=== activeTab\`. Sort retrieved chunks by \`priority\_rank ASC\`.  
\- Call \`https\://integrate.api.nvidia.com/v1/chat/completions\` using \`Authorization: Bearer \${env.NVIDIA\_API\_KEY}\` and \`model: env.NVIDIA\_MODEL \|\| "nvidia/nemotron-3.5-super"\`. If \`imageBase64\` is present, format the user message using OpenAI vision \`image\_url\` array format.  
\- System Prompt rules:  
  a) Mirror the user's exact script: English \-\> English, Roman Hinglish \-\> Roman Hinglish, Devanagari Hindi \-\> Hindi, keeping UI button/tab names in English quotes.  
  b) Prioritize CrestFlow's flagship tools: \#1 Invoices (Zero-fee UPI QR & GST PDF/GSTR-1 CSV), \#2 Clients CRM & Sub-Clients, \#3 Work Log & Drive Sync, \#4 Pro Portfolio, \#5 Dashboard & Reviews.  
  c) Strictly obey \`\[Unsupported Feature Guardrail\]\` chunks—never invent features, and never claim you can directly create invoices/clients in the database.

4\. TOOLS (GMAIL TICKET & LIVE DEV CHAT):  
\- Expose two OpenAI function tools to NVIDIA:  
  a) \`create\_gmail\_support\_ticket({ client\_email, active\_tab, issue\_summary })\`: exchanges \`GMAIL\_CLIENT\_ID\`, \`GMAIL\_CLIENT\_SECRET\`, and \`GMAIL\_REFRESH\_TOKEN\` at \`https\://oauth2.googleapis.com/token\`, then sends an RFC-2822 base64url email via \`https\://gmail.googleapis.com/gmail/v1/users/me/messages/send\` to \`env.DEVELOPER\_EMAIL\` with \`Reply-To: client\_email\`.  
  b) \`check\_live\_dev\_chat({ reason })\`: queries the \`LiveSupportRoom\` Durable Object to check if a developer WebSocket is online; if online, return \`{ handoff: true, wsUrl }\` so \`OnboardingChatWidget.tsx\` switches from AI chat to live WebSocket chat with the developer (plus build a simple \`/dev-console\` WebSocket listener hook/route for the developer).

5\. FRONTEND UPDATE (\`OnboardingChatWidget.tsx\`):  
\- Point chat requests to \`import.meta.env.VITE\_CHATBOT\_WORKER\_URL \+ "/api/chat"\`.  
\- Pass the user's current active tab (\`Dashboard\`, \`Clients\`, \`Work Log\`, \`Invoices\`, \`Reviews\`, or \`Portfolio\`), optional screenshot attachment (\`imageBase64\`), and switch to WebSocket mode when \`handoff \=== true\`.

### ---

**⚠️ Quick Pre-Launch Check**

Before testing on crestflow.space, verify these **three quick items** so nothing errors on your first test:

| Check Item | What to Verify | Why It Matters |
| :---- | :---- | :---- |
| **D1 Table Created** | Run npx wrangler d1 execute crestflow-kb-db \--remote \--command="CREATE TABLE IF NOT EXISTS kb\_chunks (id TEXT PRIMARY KEY, doc\_type TEXT, feature TEXT, page TEXT, priority TEXT, priority\_rank INTEGER, hinglish\_keywords TEXT, text TEXT);" before seeding | Ensures D1 is ready to store all 255 chunks on Step 6 |
| **Developer Email Set** | Add "DEVELOPER\_EMAIL": "your-email@gmail.com" under "vars" in wrangler.jsonc | Tells the Gmail API where to deliver client support tickets |
| **CORS Origin** | Allow both http\://localhost:5173 (local dev) and https\://crestflow.space in the Worker CORS header | Lets you test locally first and deploy smoothly to production |

Tell me if you need the **2-minute steps to grab your Gmail GMAIL\_REFRESH\_TOKEN**, or if you want me to write the **src/index.ts code directly here** instead of using an external coding assistant\!