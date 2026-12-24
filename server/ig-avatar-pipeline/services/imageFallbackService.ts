/**
 * Generates crisp monochrome fallback SVG avatars and resolves stale cached image fallbacks.
 */
export class ImageFallbackService {
  generateDefaultSvgAvatar(username: string): Buffer {
    const clean = (username || 'IG').replace(/[^a-zA-Z0-9]/g, '');
    const initials = (clean.slice(0, 2) || 'IG').toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="${initials}">
  <rect width="128" height="128" rx="64" fill="#1B1B22"/>
  <circle cx="64" cy="64" r="62.5" fill="none" stroke="#2A2A33" stroke-width="2"/>
  <text x="64" y="72" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="600" fill="#F7F7F8">${initials}</text>
</svg>`;
    return Buffer.from(svg, 'utf8');
  }
}
