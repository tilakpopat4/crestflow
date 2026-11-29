import React, { useEffect, useState } from 'react';
import { PublicPortfolioResponse } from '../types/portfolio';
import { PublicPortfolioPage } from './portfolio/PublicPortfolioPage';
import PublicProfileNotFound from './onboarding/PublicProfileNotFound';
import { PublicProfileSkeleton } from './skeletons';

interface PublicFreelancerProfileProps {
  freelancerId: string;
}

/**
 * Canonical public /:username/onboarding entry point.
 * Loads whitelisted portfolio data from /api/public/portfolio/:username so signed-out
 * prospective clients never hit Firestore directly.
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
        const res = await fetch(`/api/public/portfolio/${encodeURIComponent(freelancerId.trim().toLowerCase())}`);
        if (!res.ok) {
          if (active) setError('This portfolio is not available or has not been published yet.');
          return;
        }
        const json = (await res.json()) as PublicPortfolioResponse;
        if (active && json.success && json.profile) {
          setData(json);
          document.title = json.profile.jobTitle
            ? `${json.profile.name} — ${json.profile.jobTitle} | CrestFlow`
            : `${json.profile.name} | CrestFlow`;
        } else if (active) {
          setError('This portfolio is not available.');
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

  if (loading) return <PublicProfileSkeleton />;
  if (error || !data) return <PublicProfileNotFound error={error} />;
  return <PublicPortfolioPage data={data} />;
}
