import React, { useEffect, useState } from 'react';
import { PublicPortfolioResponse } from '../types/portfolio';
import { loadPublicPortfolio } from '../lib/portfolioApi';
import { PublicPortfolioPage } from './portfolio/PublicPortfolioPage';
import PublicProfileNotFound from './onboarding/PublicProfileNotFound';
import { IntroLoader } from '../test-landing/IntroLoader';
import '../test-landing/intro-loader.css';

interface PublicFreelancerProfileProps {
  freelancerId: string;
}

/**
 * Canonical public /:username/onboarding and /portfolio/:portfolioId entry point.
 * Loads portfolio data from /api/public/portfolio/:id with Firestore fallback in preview.
 * Uses the MP4 IntroLoader directly instead of a skeleton screen.
 */
export default function PublicFreelancerProfile({ freelancerId }: PublicFreelancerProfileProps) {
  const [data, setData] = useState<PublicPortfolioResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const json = await loadPublicPortfolio(freelancerId);
        if (active && json?.success && json.profile) {
          setData(json);
          document.title = json.profile.jobTitle
            ? `${json.profile.name} — ${json.profile.jobTitle} | CrestFlow`
            : `${json.profile.name} | CrestFlow`;
        } else if (active) {
          setError('This portfolio is not available or has not been published yet.');
        }
      } catch {
        if (active) setError('Unable to load portfolio right now. Please check your connection.');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (freelancerId) void load();
    return () => {
      active = false;
    };
  }, [freelancerId]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#FFFFFF]">
        <IntroLoader
          cacheKey="cf-vid-portfolio-intro-v1"
          backdropColor="#FFFFFF"
        />
      </div>
    );
  }
  if (error || !data) return <PublicProfileNotFound error={error} />;
  return <PublicPortfolioPage data={data} />;
}
