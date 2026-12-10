import React from 'react';

/**
 * Editorial monochrome line-art desk illustration for Clients Management.
 * Still at rest; card hover lifts client bubbles, glides the numbered brief card,
 * rotates the studio workflow gear, sways the plant, and rises coffee steam.
 */
export const ClientsIllustration: React.FC = () => (
  <div
    aria-hidden="true"
    className="lt-art-clients mx-auto flex w-full max-w-[19.5rem] sm:max-w-[21.5rem] items-center justify-center select-none"
  >
    <svg
      viewBox="60 10 217 194"
      className="h-auto w-full overflow-visible"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Top floating thought-bubble client portrait */}
      <g className="lt-clients-avatar-top">
        <circle cx="155" cy="40" r="24" fill="#F8F8FA" stroke="#E4E4E7" strokeWidth="1" />
        {/* Tiny speech/motion ticks */}
        <path
          d="M119 36 L125 38 M116 44 L123 44 M119 52 L125 50"
          stroke="#18181B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Profile hair & face */}
        <path
          d="M148 31 C150 23, 163 23, 167 31 C169 36, 168 44, 164 47"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M148 31 C146 37, 144 41, 144 43 L147 44 C147 49, 151 52, 156 51"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M153 31 C159 31, 164 36, 163 45 L167 52 C162 56, 154 57, 149 54 L151 49"
          fill="#27272A"
        />
        <circle cx="149.5" cy="39" r="1.1" fill="#18181B" />
        <path d="M147 45.5 Q149.5 47 151.5 45.5" stroke="#18181B" strokeWidth="1.1" strokeLinecap="round" />
        {/* Small thought trail dot */}
        <circle cx="132" cy="70" r="2.2" fill="#FFFFFF" stroke="#52525B" strokeWidth="1.1" />
      </g>

      {/* Left floating smiling client disc */}
      <g className="lt-clients-avatar-left">
        <circle cx="96" cy="112" r="24" fill="#71717A" />
        {/* Shoulders */}
        <path
          d="M78 134 C81 122, 90 119, 100 119 C110 119, 118 123, 121 135"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path d="M90 126 L90 135 M111 126 L111 135" stroke="#52525B" strokeWidth="1.1" strokeLinecap="round" />
        {/* Hair bob */}
        <path
          d="M84 108 C83 94, 94 87, 106 88 C116 89, 122 97, 120 112 C117 115, 114 114, 113 110 C112 103, 108 100, 101 100 C95 100, 91 104, 89 111 Z"
          fill="#18181B"
        />
        {/* Face */}
        <path
          d="M91 103 C91 115, 97 121, 105 120 C112 119, 115 113, 115 104"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Neck */}
        <path d="M98 119 L98 123 M105 119 L105 123" stroke="#18181B" strokeWidth="1.3" />
        {/* Eyes & happy smile */}
        <circle cx="99" cy="108" r="1.2" fill="#18181B" />
        <circle cx="108" cy="108" r="1.2" fill="#18181B" />
        <path d="M100 113.5 Q104 117.5 108.5 113.5 Z" fill="#18181B" />
      </g>

      {/* Subtle studio workflow gear behind character */}
      <g className="lt-clients-gear">
        <path
          d="M127 132 L130 125 L135 126 L136 133 L142 135 L146 130 L150 134 L147 140 L150 146 L157 146 L157 152 L150 153 L148 159 L153 164 L148 168 L143 164 L137 166 L136 173 L130 173 L129 166 L123 163 L118 168 L114 163 L118 158 L116 152 L109 151 L109 145 L116 144 L119 138 L114 133 L119 129 L124 134 Z"
          fill="#27272A"
        />
        <circle cx="133" cy="149" r="8" fill="#F3F4F6" />
        <circle cx="133" cy="149" r="3.5" fill="#71717A" />
      </g>

      {/* Right floating numbered brief checklist card */}
      <g className="lt-clients-list">
        <rect
          x="208"
          y="38"
          width="48"
          height="58"
          rx="3"
          fill="#D4D4D8"
          opacity="0.65"
        />
        <rect
          x="204"
          y="34"
          width="48"
          height="58"
          rx="3"
          fill="#FFFFFF"
          stroke="#27272A"
          strokeWidth="1.25"
        />
        <rect x="208" y="38" width="40" height="50" rx="1.5" fill="#E4E4E7" opacity="0.55" />
        {[0, 1, 2, 3, 4].map((idx) => {
          const y = 46 + idx * 8.5;
          return (
            <g key={idx}>
              <text
                x="211"
                y={y + 2}
                fill="#27272A"
                fontSize="6.5"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                fontWeight="600"
              >
                {idx + 1}.
              </text>
              <line
                x1="220"
                y1={y}
                x2={idx === 2 ? 242 : 245}
                y2={y}
                stroke="#3F3F46"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>

      {/* Center creator figure */}
      <g className="lt-clients-person">
        {/* Torso & collared shirt */}
        <path
          d="M126 196 C128 168, 141 153, 159 152 L177 152 C194 152, 206 163, 214 176 L231 149 L240 155 L218 193 C214 198, 207 199, 202 195 L199 196 Z"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Subtle shirt pinstripe detail */}
        <path
          d="M148 164 L148 184 M156 168 L156 184 M176 168 L176 184 M185 164 L185 184"
          stroke="#D4D4D8"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Dark shirt collar */}
        <path
          d="M153 151 L167 166 L157 174 L146 157 Z M182 151 L168 166 L178 174 L189 157 Z"
          fill="#18181B"
        />
        {/* Gesturing right hand */}
        <path
          d="M231 149 L232 135 C232 133, 235 133, 235 136 L235 143 L238 130 C238.5 128, 241.5 129, 241 131.5 L238.5 143 L243 132 C244 130, 246.5 131.5, 245.5 133.5 L241.5 144.5 L246.5 137 C248 135.5, 250 137, 248.5 139.5 L241 153 Z"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Neck */}
        <path d="M161 141 L161 155 L174 155 L174 141" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.4" />
        {/* Head & face */}
        <ellipse cx="167.5" cy="124" rx="17" ry="19" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.5" />
        {/* Ears */}
        <path d="M150.5 122 C147 122, 147 129, 151 129" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.4" />
        <path d="M184.5 122 C188 122, 188 129, 184 129" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.4" />
        {/* Tousled editorial hair */}
        <path
          d="M148 122 C144 109, 151 96, 162 96 C164 91, 173 91, 176 96 C185 97, 191 107, 187 121 C184 114, 181 112, 179 116 C177 111, 173 111, 170 116 C167 111, 162 111, 158 117 C155 113, 151 115, 148 122 Z"
          fill="#18181B"
        />
        {/* Expressive eyebrows, eyes, nose & calm expression */}
        <path d="M158 118 Q161.5 116.5 164 118.5 M171 118.5 Q173.5 116.5 177 118" stroke="#18181B" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="161.5" cy="124" r="1.4" fill="#18181B" />
        <circle cx="173.5" cy="124" r="1.4" fill="#18181B" />
        <path d="M167.5 125 L166.5 130 L169 130" stroke="#18181B" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M163.5 135 Q167.5 137.5 171.5 135" stroke="#18181B" strokeWidth="1.3" strokeLinecap="round" />
      </g>

      {/* Sleek silver-gray laptop */}
      <g>
        <path
          d="M133 166 L201 166 L196 196 L138 196 Z"
          fill="#B4B4BC"
          stroke="#71717A"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="167" cy="181" r="2.2" fill="#FFFFFF" stroke="#52525B" strokeWidth="0.9" />
      </g>

      {/* Minimalist coffee mug + rising steam wisps */}
      <g>
        <g className="lt-clients-steam">
          <path d="M97 175 Q95 170 98 166" stroke="#A1A1AA" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M103 174 Q101 169 104 165" stroke="#A1A1AA" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <path
          d="M91 180 L108 180 L107 196 L92 196 Z"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M91 183 C86 183, 86 192, 91.5 192"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </g>

      {/* Small desk plant with gentle hover sway */}
      <g>
        <g className="lt-clients-plant">
          <path d="M242 178 C236 169, 232 162, 234 156 C241 159, 245 167, 245 178 Z" fill="#52525B" />
          <path d="M246 178 C246 164, 248 153, 253 148 C256 156, 254 167, 249 178 Z" fill="#27272A" />
          <path d="M249 178 C255 169, 261 163, 265 161 C264 169, 258 175, 251 178 Z" fill="#71717A" />
        </g>
        <path
          d="M238 178 L256 178 L253 196 L241 196 Z"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M240.5 189 L253.5 189 L253 196 L241 196 Z" fill="#18181B" />
      </g>

      {/* Crisp desk baseline */}
      <line x1="78" y1="196" x2="262" y2="196" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  </div>
);
