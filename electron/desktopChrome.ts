/**
 * Branded HTML surfaces for the CrestFlow Windows desktop shell
 * (Adobe-style floating rounded splash card and offline recovery screen).
 */

export function buildSplashHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';" />
<title>CrestFlow</title>
<style>
  * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
  html, body {
    margin: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif;
  }
  .card {
    position: relative;
    width: 644px;
    height: 322px;
    border-radius: 28px;
    overflow: hidden;
    background:
      radial-gradient(ellipse 68% 45% at 48% 104%, rgba(255, 255, 255, 0.085) 0%, rgba(255, 255, 255, 0.02) 48%, transparent 78%),
      linear-gradient(155deg, #101013 0%, #09090B 56%, #0D0D10 100%);
    border: 1px solid rgba(255, 255, 255, 0.08);
    box-shadow: 0 10px 24px -6px rgba(0, 0, 0, 0.48);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 36px 40px 36px 56px;
    animation: cardIn 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  @keyframes cardIn {
    from { opacity: 0; transform: scale(0.975); }
    to { opacity: 1; transform: scale(1); }
  }
  .grain {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.065;
    mix-blend-mode: overlay;
  }
  .left {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    justify-content: center;
    max-width: 240px;
    margin-top: 6px;
  }
  .cf-logo {
    width: 84px;
    height: 62px;
    margin-left: -4px;
    margin-bottom: 22px;
  }
  .copyright {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: -0.01em;
    color: rgba(244, 244, 245, 0.88);
    line-height: 1.4;
  }
  .status {
    margin-top: 10px;
    font-size: 10.5px;
    font-weight: 400;
    color: rgba(161, 161, 170, 0.88);
    letter-spacing: 0.005em;
    min-height: 15px;
  }
  .right {
    position: relative;
    z-index: 2;
    width: 278px;
    height: 244px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 4px;
    margin-top: 6px;
  }
  .rgb-badge {
    position: absolute;
    right: 22px;
    bottom: 18px;
    z-index: 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    opacity: 0.94;
  }
  .rgb-label {
    font-size: 6px;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: rgba(244, 244, 245, 0.88);
  }
</style>
</head>
<body>
  <div class="card">
    <svg class="grain" width="100%" height="100%" aria-hidden="true">
      <filter id="cf-noise">
        <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
      </filter>
      <rect width="100%" height="100%" filter="url(#cf-noise)" />
    </svg>

    <div class="left">
      <svg class="cf-logo" viewBox="60 155 585 390" fill="none" aria-label="CrestFlow">
        <g fill="#FFFFFF">
          <path d="M 630.2 171.5 L 297.0 171.5 L 280.0 173.0 L 267.2 176.0 L 258.5 179.0 L 249.5 183.2 L 241.5 188.0 L 234.5 193.0 L 225.2 201.0 L 84.2 344.0 L 79.0 351.8 L 75.0 360.0 L 72.0 370.2 L 71.0 376.8 L 71.0 389.2 L 72.0 396.0 L 76.0 409.0 L 80.0 417.0 L 86.2 425.8 L 176.0 515.5 L 181.5 519.8 L 189.2 523.8 L 200.5 527.5 L 212.2 529.5 L 237.5 529.8 L 256.0 527.2 L 272.5 527.0 L 285.0 525.5 L 300.8 521.8 L 314.0 516.8 L 326.0 510.5 L 336.5 503.8 L 346.5 495.8 L 357.8 484.8 L 407.5 413.2 L 404.0 412.0 L 367.5 404.5 L 358.5 405.0 L 346.8 408.0 L 332.8 415.0 L 321.8 424.0 L 289.0 462.5 L 282.2 469.0 L 276.8 472.0 L 270.0 474.0 L 261.5 474.2 L 253.8 473.0 L 247.2 470.8 L 240.2 467.0 L 233.2 461.8 L 194.8 424.8 L 191.0 419.0 L 188.0 411.2 L 186.8 405.2 L 185.8 395.2 L 186.0 389.2 L 188.0 376.5 L 190.8 368.5 L 195.0 360.8 L 278.5 277.2 L 290.8 267.8 L 301.0 262.0 L 315.8 256.8 L 334.0 254.0 L 552.2 253.5 L 560.2 253.5 L 568.0 250.8 L 575.5 247.5 L 583.2 242.8 L 590.2 237.0 L 596.8 230.0 L 602.5 222.0 L 629.5 174.0 Z" />
          <path d="M 267.2 428.8 L 281.0 413.5 L 302.5 393.0 L 310.5 386.8 L 321.5 379.8 L 326.8 377.0 L 336.5 373.8 L 351.5 372.5 L 375.5 372.5 L 537.8 372.5 L 549.8 372.5 L 562.2 365.8 L 574.8 357.8 L 581.2 352.5 L 590.8 343.2 L 599.0 334.2 L 610.8 319.0 L 620.8 304.0 L 630.0 286.5 L 379.8 286.5 L 368.5 286.5 L 355.2 291.0 L 342.2 298.0 L 330.8 307.0 L 321.8 316.8 L 313.2 328.8 L 305.2 342.5 L 293.0 367.5 Z" />
        </g>
      </svg>
      <div class="copyright">&#169;2026 CrestFlow All Rights Reserved</div>
      <div id="status" class="status">Initializing Application...</div>
    </div>

    <div class="right" aria-hidden="true">
      <svg width="268" height="240" viewBox="0 0 280 250" fill="none">
        <!-- Floor shadow -->
        <ellipse cx="185" cy="212" rx="68" ry="12" fill="rgba(0,0,0,0.45)" />

        <!-- Desk frame (left & back wireframe legs) -->
        <path d="M56 122 L56 196 C56 202 62 204 68 206 L128 228 C134 230 140 227 140 220 L140 162" stroke="#F4E6E3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M140 162 L212 126 L212 190" stroke="#F4E6E3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />

        <!-- Hanging messenger bag on left desk leg -->
        <path d="M54 128 C44 128 42 142 46 150" stroke="#F4E6E3" stroke-width="2" stroke-linecap="round" />
        <path d="M40 146 L74 139 C79 138 83 141 84 146 L86 177 C87 183 82 188 76 189 L44 195 C38 196 34 192 34 186 L35 153 C35 149 37 147 40 146 Z" fill="#FAFAFA" stroke="#18181B" stroke-width="1.5" />
        <path d="M36 153 L83 145 L84 163 C84 167 80 170 75 171 L43 177 C38 178 35 175 35 170 Z" fill="#F4F4F5" stroke="#18181B" stroke-width="1.4" />
        <rect x="54" y="162" width="12" height="5" rx="1.5" fill="#18181B" />

        <!-- Desk top -->
        <polygon points="40,122 142,84 226,118 128,162" fill="#1E2126" stroke="#2F333B" stroke-width="1.2" />
        <polygon points="40,122 128,162 128,171 40,131" fill="#14161A" />
        <polygon points="128,162 226,118 226,127 128,171" fill="#17191E" />

        <!-- Desk lamp -->
        <ellipse cx="82" cy="118" rx="9" ry="4" fill="#14161A" stroke="#3F3F46" stroke-width="1" />
        <path d="M82 117 L79 84 L96 74" stroke="#F4E6E3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M93 70 C99 66 107 69 108 77 L95 82 C92 78 91 73 93 70 Z" fill="#F4DFDC" stroke="#18181B" stroke-width="1.2" />

        <!-- Pen cup -->
        <rect x="148" y="83" width="12" height="16" rx="2" fill="#F4DFDC" stroke="#18181B" stroke-width="1.2" />
        <line x1="152" y1="76" x2="153" y2="83" stroke="#18181B" stroke-width="1.5" stroke-linecap="round" />
        <line x1="157" y1="75" x2="156" y2="83" stroke="#52525B" stroke-width="1.5" stroke-linecap="round" />

        <!-- Laptop -->
        <polygon points="94,91 136,76 146,108 104,123" fill="#18181B" stroke="#3F3F46" stroke-width="1.2" />
        <polygon points="98,94 133,81 141,106 106,119" fill="#F9EDE9" />
        <line x1="116" y1="88" x2="124" y2="112" stroke="#D4C5C1" stroke-width="1" />
        <polygon points="104,123 146,108 168,119 126,135" fill="#272A30" stroke="#3F3F46" stroke-width="1" />
        <polygon points="111,122 145,110 158,117 124,130" fill="#18181B" />

        <!-- Notebooks stack on desk -->
        <polygon points="102,135 128,125 144,134 118,144" fill="#272A30" stroke="#18181B" stroke-width="1" />
        <polygon points="102,135 118,144 118,150 102,141" fill="#F4DFDC" />
        <polygon points="118,144 144,134 144,140 118,150" fill="#E4CECA" />

        <!-- Person legs & shoes -->
        <path d="M150 172 L152 212 L162 212 L164 174 Z" fill="#52525B" />
        <path d="M150 208 C144 210 142 216 148 219 L164 219 C166 215 162 210 158 208 Z" fill="#3F3F46" />
        <path d="M148 212 L158 212 L158 216 L146 216 Z" fill="#F4E6E3" />

        <!-- Person torso / sweater -->
        <path d="M174 112 C188 106 206 112 214 128 L206 168 L164 166 L160 132 C161 122 166 116 174 112 Z" fill="#F6E5E2" stroke="#18181B" stroke-width="1.3" />
        <!-- Left arm reaching to keyboard -->
        <path d="M168 122 L144 136 L132 135" stroke="#F6E5E2" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M134 135 L125 133" stroke="#F4DFDC" stroke-width="5.5" stroke-linecap="round" />
        <rect x="136" y="130" width="7" height="10" rx="2" transform="rotate(15 136 130)" fill="#18181B" />

        <!-- Head & hair -->
        <circle cx="184" cy="91" r="12" fill="#F6E5E2" stroke="#18181B" stroke-width="1.2" />
        <path d="M176 81 C182 74 195 76 198 86 L200 107 C194 110 187 109 184 103 L183 92 C179 90 175 86 176 81 Z" fill="#3F4248" stroke="#18181B" stroke-width="1.2" />
        <path d="M173 91 L179 92" stroke="#18181B" stroke-width="1.3" stroke-linecap="round" />

        <!-- Chair legs -->
        <line x1="164" y1="184" x2="155" y2="225" stroke="#F4E6E3" stroke-width="2.6" stroke-linecap="round" />
        <line x1="186" y1="190" x2="184" y2="232" stroke="#F4E6E3" stroke-width="2.6" stroke-linecap="round" />
        <line x1="215" y1="184" x2="227" y2="224" stroke="#F4E6E3" stroke-width="2.6" stroke-linecap="round" />

        <!-- Chair seat & backrest -->
        <ellipse cx="190" cy="182" rx="33" ry="12" fill="#18181B" stroke="#2F333B" stroke-width="1.2" />
        <path d="M170 144 C172 121 198 111 218 118 C230 123 231 146 225 170 C219 184 194 189 178 182 C169 177 169 159 170 144 Z" fill="#1E2025" stroke="#2F333B" stroke-width="1.3" />
      </svg>
    </div>

    <div class="rgb-badge" aria-hidden="true">
      <svg width="20" height="18" viewBox="48 48 882 770" fill="none">
        <g>
          <polygon points="59,345 238,61 260,159 161,326" fill="#E43E26" />
          <polygon points="238,61 470,120 474,389 403,356 402,192 260,159" fill="#F96D55" />
          <polygon points="474,389 234,528 59,345 161,326 261,427 403,356" fill="#B08DD9" />
          <polygon points="260,159 402,192 403,356 261,427 161,326" fill="#E43E26" />
        </g>
        <g>
          <polygon points="505,393 507,120 753,59 719,158 577,192 576,354" fill="#273ABD" />
          <polygon points="753,59 918,347 815,326 719,158" fill="#394CE8" />
          <polygon points="918,347 745,528 718,425 815,326" fill="#3FC6C8" />
          <polygon points="745,528 505,393 576,354 718,425" fill="#2AA0A6" />
          <polygon points="719,158 815,326 718,425 576,354 577,192" fill="#394CE8" />
        </g>
        <g>
          <polygon points="334,806 255,558 494,421 494,513 357,585 394,720" fill="#16634B" />
          <polygon points="494,421 724,572 651,804 587,719 625,591 494,513" fill="#C5CA31" />
          <polygon points="651,804 334,806 394,720 587,719" fill="#2A9C9D" />
          <polygon points="494,513 625,591 587,719 394,720 357,585" fill="#668B3C" />
        </g>
      </svg>
      <span class="rgb-label">RGB Dev</span>
    </div>
  </div>

  <script>
    const steps = [
      'Initializing Application...',
      'Syncing Workspace & Clients...',
      'Verifying Subscription...',
    ];
    let idx = 0;
    const el = document.getElementById('status');
    setInterval(() => {
      idx = (idx + 1) % steps.length;
      if (el) el.textContent = steps[idx];
    }, 1400);
  </script>
</body>
</html>`;
}

export function buildOfflineHtml(targetUrl: string): string {
  const safeUrl = targetUrl.replace(/[<>"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';" />
<title>CrestFlow — Connection Interrupted</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    background: #0B0B0E;
    color: #F7F7F8;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif;
  }
  .card {
    width: 90%;
    max-width: 440px;
    background: #131318;
    border: 1px solid #2A2A33;
    border-radius: 12px;
    padding: 28px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #F0607A;
    background: rgba(240, 96, 122, 0.12);
    border: 1px solid rgba(240, 96, 122, 0.25);
    padding: 4px 10px;
    border-radius: 999px;
    margin-bottom: 14px;
  }
  h1 { margin: 0 0 8px; font-size: 20px; font-weight: 600; }
  p { margin: 0 0 22px; color: #A1A1AA; font-size: 14px; line-height: 1.55; }
  .actions { display: flex; gap: 10px; }
  button {
    flex: 1;
    height: 40px;
    border-radius: 8px;
    border: 0;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .primary { background: #E0002B; color: #F7F7F8; }
  .primary:hover { background: #FF2D4A; }
  .secondary { background: #1B1B22; color: #F7F7F8; border: 1px solid #2A2A33; }
</style>
</head>
<body>
  <div class="card">
    <div class="badge">Offline</div>
    <h1>Connection Interrupted</h1>
    <p>CrestFlow Desktop needs an active internet connection to sync your clients, invoices, and subscription status.</p>
    <div class="actions">
      <button class="primary" onclick="retry()">Reconnect</button>
      <button class="secondary" onclick="window.crestflowDesktop && window.crestflowDesktop.openExternalUrl('https://crestflow.space')">Open Web</button>
    </div>
  </div>
  <script>
    function retry() {
      window.location.href = ${JSON.stringify(safeUrl)};
    }
  </script>
</body>
</html>`;
}
