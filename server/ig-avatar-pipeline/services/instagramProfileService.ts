import type { PipelineConfig } from '../config';

export type UpstreamErrorKind = 'permanent' | 'rate_limited' | 'transient';

export class UpstreamInstagramError extends Error {
  constructor(
    message: string,
    public readonly kind: UpstreamErrorKind,
    public readonly statusCode?: number,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'UpstreamInstagramError';
  }
}

export interface AuthorizedProfileMetadata {
  username: string;
  imageUrl: string;
  source: 'instagram_graph_api';
}

export type UpstreamFetcher = (username: string) => Promise<AuthorizedProfileMetadata>;

/**
 * Authorized Instagram API client.
 * Strictly uses official Graph API endpoints when INSTAGRAM_ACCESS_TOKEN is configured.
 * Never performs unauthorized scraping, CAPTCHA bypass, or anti-bot evasion.
 */
export class InstagramProfileService {
  constructor(
    private readonly config: PipelineConfig,
    private readonly customFetcher?: UpstreamFetcher,
  ) {}

  async fetchAuthorizedProfile(username: string): Promise<AuthorizedProfileMetadata> {
    if (this.customFetcher) {
      return this.customFetcher(username);
    }

    const token = this.config.instagramAccessToken;
    if (!token) {
      throw new UpstreamInstagramError(
        'INSTAGRAM_ACCESS_TOKEN is not configured; authorized Instagram Graph API access is required.',
        'permanent',
        401,
      );
    }

    const endpoint =
      `${this.config.instagramGraphBaseUrl}/me` +
      `?fields=username,profile_picture_url` +
      `&access_token=${encodeURIComponent(token)}`;

    let res: Response;
    try {
      res = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
      });
    } catch (err) {
      throw new UpstreamInstagramError(
        `Network error reaching Instagram Graph API: ${err instanceof Error ? err.message : String(err)}`,
        'transient',
      );
    }

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after')) || 3600;
      throw new UpstreamInstagramError('Instagram API rate limit reached.', 'rate_limited', 429, retryAfter);
    }

    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
      throw new UpstreamInstagramError(
        `Instagram API rejected request with HTTP ${res.status}.`,
        'permanent',
        res.status,
      );
    }

    if (!res.ok) {
      throw new UpstreamInstagramError(
        `Instagram API temporary error HTTP ${res.status}.`,
        'transient',
        res.status,
      );
    }

    const data = (await res.json()) as {
      username?: string;
      profile_picture_url?: string;
      error?: { message?: string; code?: number };
    };

    if (data.error) {
      const code = data.error.code;
      const isRate = code === 4 || code === 17 || code === 32 || code === 613;
      const isAuth = code === 190 || code === 10 || code === 200;
      throw new UpstreamInstagramError(
        data.error.message || 'Instagram Graph API returned an error.',
        isRate ? 'rate_limited' : isAuth ? 'permanent' : 'transient',
      );
    }

    if (data.username && data.username.toLowerCase() !== username.toLowerCase()) {
      throw new UpstreamInstagramError(
        `Token is not authorized for @${username} (authorized account is @${data.username}).`,
        'permanent',
        403,
      );
    }

    if (!data.profile_picture_url) {
      throw new UpstreamInstagramError(
        `No profile_picture_url returned for @${username}.`,
        'permanent',
        404,
      );
    }

    return {
      username: username.toLowerCase(),
      imageUrl: data.profile_picture_url,
      source: 'instagram_graph_api',
    };
  }
}
