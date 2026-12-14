import React, { useState, useMemo } from 'react';
import {
  Compass,
  Search,
  ExternalLink,
  Copy,
  Check,
  FileCode,
} from 'lucide-react';
import { SITEMAP_PAGES, PageCategory } from './sitemapData';
import { ADMIN_APP_URL, isDedicatedAdminHostname, MAIN_APP_URL } from '../../shared/adminHost';

/**
 * AdminSitemapManager renders a complete live directory of all pages and routes
 * connected to the CrestFlow portal.
 */
export const AdminSitemapManager: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PageCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isStandaloneAdmin =
    typeof window !== 'undefined' && isDedicatedAdminHostname(window.location.hostname);
  const mainOrigin = isStandaloneAdmin
    ? MAIN_APP_URL
    : typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : MAIN_APP_URL;

  const resolvePageUrl = (samplePath: string, category: PageCategory): string => {
    if (samplePath.startsWith('http://') || samplePath.startsWith('https://')) return samplePath;
    if (category === 'admin') return ADMIN_APP_URL;
    return `${mainOrigin}${samplePath}`;
  };

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SITEMAP_PAGES.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.accessLevel.toLowerCase().includes(q)
      );
    });
  }, [search, selectedCategory]);

  const copyUrl = async (fullUrl: string, id: string) => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const counts = useMemo(
    () => ({
      all: SITEMAP_PAGES.length,
      public: SITEMAP_PAGES.filter((p) => p.category === 'public').length,
      client: SITEMAP_PAGES.filter((p) => p.category === 'client').length,
      workspace: SITEMAP_PAGES.filter((p) => p.category === 'workspace').length,
      admin: SITEMAP_PAGES.filter((p) => p.category === 'admin').length,
    }),
    []
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-bg-surface border border-border-default rounded-xl p-5 sm:p-6 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-bg-surface-raised border border-border-default text-text-primary">
              <Compass size={20} />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-text-primary">
                Portal Sitemap &amp; Connected Pages
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Live registry of every route, public portal, client intake channel, and workspace tab.
              </p>
            </div>
          </div>

          <a
            href={`${mainOrigin}/sitemap.xml`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-surface hover:bg-bg-surface-raised text-xs font-semibold text-text-secondary transition-colors self-start sm:self-auto cursor-pointer"
          >
            <FileCode size={14} className="text-accent-critical-critical" />
            <span>View XML Sitemap</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1 border border-border-default">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Connected Pages
          </div>
          <div className="text-2xl font-bold">{counts.all}</div>
        </div>
        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1 border border-border-default">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Public &amp; Legal
          </div>
          <div className="text-2xl font-bold text-text-primary">{counts.public}</div>
        </div>
        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1 border border-border-default">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Public Portals &amp; Intake
          </div>
          <div className="text-2xl font-bold text-accent-critical-critical">{counts.client}</div>
        </div>
        <div className="bg-bg-surface rounded-xl p-4 sm:p-5 space-y-1 border border-border-default">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Workspace Tabs
          </div>
          <div className="text-2xl font-bold">{counts.workspace}</div>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" size={16} />
          <input
            type="text"
            placeholder="Search pages by name, path, or access level..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-bg-surface border border-border-default rounded-xl pl-10 pr-4 py-2 text-sm outline-none focus:border-border-default transition-colors"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-bg-surface p-1 rounded-xl self-start sm:self-auto overflow-x-auto max-w-full">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'public', label: `Public (${counts.public})` },
            { id: 'client', label: `Client & Portals (${counts.client})` },
            { id: 'workspace', label: `Workspace (${counts.workspace})` },
            { id: 'admin', label: `Admin (${counts.admin})` },
          ].map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border-0 whitespace-nowrap ${
                  isActive
                    ? 'bg-bg-surface-raised text-text-primary'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pages Table / Card Grid */}
      <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden">
        <div className="divide-y divide-border-default">
          {filteredPages.map((page) => {
            const isCopied = copiedId === page.id;
            const fullUrl = resolvePageUrl(page.samplePath, page.category);
            return (
              <div
                key={page.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-bg-surface transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-text-primary">
                      {page.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                        page.category === 'public'
                          ? 'bg-bg-surface text-text-secondary'
                          : page.category === 'client'
                          ? 'bg-bg-surface text-text-secondary'
                          : page.category === 'workspace'
                          ? 'bg-bg-surface text-text-secondary'
                          : 'bg-bg-surface text-text-primary'
                      }`}
                    >
                      {page.accessLevel}
                    </span>
                    {page.inXmlSitemap && (
                      <span className="text-[10px] text-text-secondary font-mono">
                        (sitemap.xml)
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-text-secondary leading-relaxed">
                    {page.description}
                  </p>

                  <div className="flex items-center gap-2 text-xs font-mono text-text-secondary">
                    <span className="font-semibold text-accent-critical-critical">
                      {page.path}
                    </span>
                    <span className="text-text-secondary">→</span>
                    <span className="text-text-secondary truncate">{fullUrl}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                  <button
                    type="button"
                    onClick={() => copyUrl(fullUrl, page.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg-surface hover:bg-bg-surface-raised text-xs font-semibold text-text-secondary transition-colors cursor-pointer border-0"
                    title="Copy full URL"
                  >
                    {isCopied ? <Check size={13} className="text-accent-critical-critical" /> : <Copy size={13} />}
                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <a
                    href={fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary text-xs font-semibold transition-colors cursor-pointer"
                    title="Open page in new tab"
                  >
                    <span>Open</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AdminSitemapManager;
