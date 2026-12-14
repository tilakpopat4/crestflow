import React, { useId } from 'react';

const BRIEF_ROW_WIDTHS = [23, 19, 24, 16] as const;

/**
 * Editorial monochrome line-art desk illustration for Clients Management.
 * Still at rest; card hover lifts client bubbles, glides the numbered brief card,
 * rotates the studio workflow gear, sways the plant, and rises coffee steam.
 */
export const ClientsIllustration: React.FC = () => {
  const idPrefix = useId();
  const floorShadowId = `${idPrefix}-clients-floor`;
  const laptopGradId = `${idPrefix}-clients-laptop`;
  const topClipId = `${idPrefix}-clients-top-clip`;
  const leftClipId = `${idPrefix}-clients-left-clip`;

  return (
    <div
      aria-hidden="true"
      className="lt-art-clients mx-auto flex w-full max-w-[19.5rem] sm:max-w-[21.5rem] items-center justify-center select-none"
    >
      <svg viewBox="60 10 217 198" className="h-auto w-full overflow-visible" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id={floorShadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.10" />
            <stop offset="52%" stopColor="#111111" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={laptopGradId} x1="133" y1="166" x2="201" y2="196" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E4E4E7" />
            <stop offset="55%" stopColor="#D4D4D8" />
            <stop offset="100%" stopColor="#B8B8C0" />
          </linearGradient>
          <clipPath id={topClipId}>
            <circle cx="155" cy="40" r="22.5" />
          </clipPath>
          <clipPath id={leftClipId}>
            <circle cx="96" cy="112" r="22.5" />
          </clipPath>
        </defs>

        {/* Minimal overhead whisper floor shadow beneath the desk */}
        <ellipse className="lt-clients-shadow" cx="170" cy="201.5" rx="92" ry="6" fill={`url(#${floorShadowId})`} />

        {/* Top floating thought-bubble client portrait */}
        <g className="lt-clients-avatar-top">
          <circle cx="155" cy="40" r="23" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" />
          <g clipPath={`url(#${topClipId})`}>
            <circle cx="155" cy="40" r="22.5" fill="#F8F8FA" />
            <path d="M138 64 C140 53, 147 49, 155 49 C163 49, 170 53, 172 64 Z" fill="#27272A" />
            <path d="M150 49.5 L155 54 L160 49.5" fill="#FFFFFF" />
            <rect x="152" y="44" width="6" height="6" rx="2.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.65" />
            <path
              d="M144 38 C143 27, 150 22, 158 23 C165 24, 168 30, 166 40 C164 42, 163 40, 162 36 C160 32, 156 30, 151 31 C148 32, 146 35, 144 38 Z"
              fill="#18181B"
            />
            <path
              d="M147 34 C147 43, 150.5 47.5, 155.5 47.5 C160.5 47.5, 163.5 43, 163.5 35"
              fill="#FFFFFF"
              stroke="#18181B"
              strokeWidth="0.7"
              strokeLinecap="round"
            />
            <circle cx="152.5" cy="38.5" r="1" fill="#18181B" />
            <circle cx="158.5" cy="38.5" r="1" fill="#18181B" />
            <path d="M153.5 42.8 Q155.5 44.4 157.8 42.8" stroke="#18181B" strokeWidth="0.85" strokeLinecap="round" />
          </g>
          <path d="M123 35 L128 37 M121 42 L126.5 42 M123.5 49 L128 47.5" stroke="#52525B" strokeWidth="0.9" strokeLinecap="round" />
          <circle cx="141" cy="67" r="2.2" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.65" />
          <circle cx="135" cy="73.5" r="1.4" fill="#FFFFFF" stroke="#52525B" strokeWidth="0.6" />
        </g>

        {/* Left floating smiling client disc (cleanly clipped inside circle) */}
        <g className="lt-clients-avatar-left">
          <circle cx="96" cy="112" r="23" fill="#52525B" stroke="#18181B" strokeWidth="0.7" />
          <g clipPath={`url(#${leftClipId})`}>
            <circle cx="96" cy="112" r="22.5" fill="#71717A" />
            <path d="M75 137 C78 124, 86 120, 96 120 C106 120, 114 124, 117 137 Z" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" />
            <path d="M87 127 L87 136 M105 127 L105 136" stroke="#A1A1AA" strokeWidth="0.8" strokeLinecap="round" />
            <path
              d="M82 111 C81 97, 88 89, 98 89 C108 89, 114 97, 112 113 C109 115, 107 113, 106 108 C105 102, 101 99, 96 99 C91 99, 87 103, 86 110 Z"
              fill="#18181B"
            />
            <rect x="92.5" y="116" width="7" height="6" rx="2.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.65" />
            <path
              d="M87.5 103 C87.5 114, 91.5 119.5, 96.5 119.5 C101.5 119.5, 105.5 114, 105.5 103.5"
              fill="#FFFFFF"
              stroke="#18181B"
              strokeWidth="0.7"
              strokeLinecap="round"
            />
            <circle cx="93" cy="108.5" r="1.1" fill="#18181B" />
            <circle cx="100" cy="108.5" r="1.1" fill="#18181B" />
            <path d="M93.5 113.2 Q96.5 116.4 99.8 113.2" stroke="#18181B" strokeWidth="0.95" strokeLinecap="round" />
          </g>
          <circle cx="96" cy="112" r="23" stroke="#18181B" strokeWidth="0.7" />
        </g>

        {/* Subtle studio workflow gear behind character */}
        <g className="lt-clients-gear">
          <path
            d="M127 132 L130 125 L135 126 L136 133 L142 135 L146 130 L150 134 L147 140 L150 146 L157 146 L157 152 L150 153 L148 159 L153 164 L148 168 L143 164 L137 166 L136 173 L130 173 L129 166 L123 163 L118 168 L114 163 L118 158 L116 152 L109 151 L109 145 L116 144 L119 138 L114 133 L119 129 L124 134 Z"
            fill="#3F3F46"
            stroke="#18181B"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          <circle cx="133" cy="149" r="8.5" fill="#F3F4F6" stroke="#18181B" strokeWidth="0.65" />
          <circle cx="133" cy="149" r="3.6" fill="#71717A" />
        </g>

        {/* Right floating brief checklist card */}
        <g className="lt-clients-list">
          <rect x="208" y="38" width="48" height="58" rx="5" fill="#D4D4D8" opacity="0.65" />
          <rect x="204" y="34" width="48" height="58" rx="5" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.65" />
          <path d="M204 39 C204 36.2 206.2 34 209 34 H247 C249.8 34 252 36.2 252 39 V44 H204 Z" fill="#27272A" />
          <circle cx="210.5" cy="39" r="1.2" fill="#FFFFFF" opacity="0.85" />
          <line x1="215" y1="39" x2="233" y2="39" stroke="#E4E4E7" strokeWidth="1.4" strokeLinecap="round" />
          {BRIEF_ROW_WIDTHS.map((w, idx) => {
            const y = 52.5 + idx * 9.5;
            return (
              <g key={idx}>
                <circle cx="211.5" cy={y} r="2.4" fill={idx < 2 ? '#27272A' : '#F4F4F5'} stroke="#18181B" strokeWidth="0.55" />
                {idx < 2 && (
                  <path
                    d={`M210.3 ${y} L211.2 ${y + 0.9} L212.8 ${y - 0.9}`}
                    stroke="#FFFFFF"
                    strokeWidth="0.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                <line x1="217.5" y1={y} x2={217.5 + w} y2={y} stroke={idx < 2 ? '#3F3F46' : '#A1A1AA'} strokeWidth="1.5" strokeLinecap="round" />
              </g>
            );
          })}
        </g>

        {/* Center creator figure */}
        <g className="lt-clients-person">
          <path
            d="M126 196 C128 168, 141 153, 159 152 L177 152 C194 152, 206 162, 214 174 L229 149 C230.5 146.5, 234 146, 236.5 147.8 C239 149.5, 239.5 152.8, 237.8 155.4 L218.5 190.5 C215 196.5, 208 198, 202.5 194.5 L200 196 Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          <path d="M148 164 L148 184 M156 168 L156 184 M178 168 L178 184 M186 164 L186 184" stroke="#E4E4E7" strokeWidth="0.9" strokeLinecap="round" />
          <path d="M154 151.5 L167.5 165.5 L157.5 172 L147.5 157 Z M181 151.5 L167.5 165.5 L177.5 172 L187.5 157 Z" fill="#18181B" />
          <path
            d="M229.5 148.5 L231.5 137 C232 135, 234.5 135.2, 234.5 137.3 L234.2 142.5 L237.2 134 C237.8 132.2, 240.3 133, 239.8 135 L237.6 143 L241.5 136.2 C242.5 134.6, 244.8 135.8, 243.8 137.5 L240 145 L243.5 140.5 C244.7 139.2, 246.5 140.5, 245.4 142.2 L238.2 152.5 Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path d="M161.5 140.5 L161.5 154.5 L173.5 154.5 L173.5 140.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" />
          <path d="M151 122 C147.5 122, 147.5 129, 151.5 129" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" />
          <path d="M184 122 C187.5 122, 187.5 129, 183.5 129" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" />
          <ellipse cx="167.5" cy="124" rx="16.5" ry="18.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.75" />
          <path
            d="M149 122 C145.5 109, 152 96.5, 162.5 96.5 C165 92, 173.5 92, 176.5 96.5 C185 97.5, 190.5 107.5, 186.5 121 C183.5 114.5, 180.5 112.5, 178.5 116 C176.5 111.5, 172.5 111.5, 170 116 C167 111.5, 162 111.5, 158.5 117 C155.5 113.5, 152 115.5, 149 122 Z"
            fill="#18181B"
          />
          <path d="M158 103 Q167 99 176 103.5" stroke="#52525B" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
          <path d="M158.5 118.5 Q161.5 117 164 118.8 M171 118.8 Q173.5 117 176.5 118.5" stroke="#18181B" strokeWidth="0.95" strokeLinecap="round" />
          <circle cx="161.5" cy="124" r="1.3" fill="#18181B" />
          <circle cx="173.5" cy="124" r="1.3" fill="#18181B" />
          <path d="M167.5 125 L166.7 129.5 L169 129.5" stroke="#18181B" strokeWidth="0.85" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M163.5 134.5 Q167.5 137.2 171.5 134.5" stroke="#18181B" strokeWidth="1" strokeLinecap="round" />
        </g>

        {/* Sleek studio aluminum laptop */}
        <g>
          <path
            d="M133 166 C133 164.5 134.2 163.5 135.7 163.5 H198.3 C199.8 163.5 201 164.5 201 166 L196.5 196 H137.5 Z"
            fill={`url(#${laptopGradId})`}
            stroke="#18181B"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <line x1="138" y1="166.2" x2="196" y2="166.2" stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" opacity="0.75" />
          <rect x="134" y="193.5" width="66" height="2.5" rx="1.2" fill="#27272A" />
          <circle cx="167" cy="179.5" r="2.6" fill="#FFFFFF" stroke="#52525B" strokeWidth="0.65" />
        </g>

        {/* Minimalist ceramic coffee mug + rising steam wisps */}
        <g>
          <g className="lt-clients-steam">
            <path d="M97 175 Q95 170 98 166" stroke="#A1A1AA" strokeWidth="1" strokeLinecap="round" />
            <path d="M103 174 Q101 169 104 165" stroke="#A1A1AA" strokeWidth="1" strokeLinecap="round" />
          </g>
          <path d="M91 182.5 C86.5 182.5, 86.5 191.5, 91.5 191.5" stroke="#18181B" strokeWidth="0.7" strokeLinecap="round" />
          <path
            d="M91 180 C91 179.4 91.5 179 92.2 179 H107.8 C108.5 179 109 179.4 109 180 L107.8 194.5 C107.6 195.4 106.9 196 106 196 H94 C93.1 196 92.4 195.4 92.2 194.5 Z"
            fill="#FFFFFF"
            stroke="#18181B"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <line x1="94.5" y1="184" x2="105.5" y2="184" stroke="#E4E4E7" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* Small desk plant with gentle hover sway */}
        <g>
          <g className="lt-clients-plant">
            <path d="M242.5 178 C236.5 169.5, 232.5 162, 234.5 156.5 C241 159.5, 245 167.5, 245.5 178 Z" fill="#52525B" />
            <path d="M246 178 C246 164, 248 153, 253 148.5 C256 156.5, 254 167.5, 249 178 Z" fill="#27272A" />
            <path d="M249 178 C255 169.5, 260.5 163.5, 264.5 161.5 C263.5 169, 257.5 175, 251 178 Z" fill="#71717A" />
          </g>
          <path d="M238.5 178 H255.5 L252.8 196 H241.2 Z" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.7" strokeLinejoin="round" />
          <path d="M240.5 189 H253.5 L252.8 196 H241.2 Z" fill="#27272A" />
        </g>

        {/* Crisp hairline desk surface */}
        <line x1="78" y1="196" x2="262" y2="196" stroke="#18181B" strokeWidth="0.75" strokeLinecap="round" />
      </svg>
    </div>
  );
};
