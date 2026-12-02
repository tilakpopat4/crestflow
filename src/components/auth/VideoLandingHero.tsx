import React from 'react';
import { WorkflowIllustration } from './WorkflowIllustration';
import { HeroConfig } from '../../lib/heroConfig';
import { TRIAL_PROMISE_COPY } from '../../shared/pricing';

interface VideoLandingHeroProps {
  config: HeroConfig;
}

/**
 * VideoLandingHero renders the left hero content on the sign-in screen.
 */
export const VideoLandingHero: React.FC<VideoLandingHeroProps> = ({ config }) => {
  const renderHeadline = () => {
    if (!config.headlineHighlight || !config.headline.includes(config.headlineHighlight)) {
      return (
        <>
          Invoice. Scan. <span className="text-accent-critical-critical">Get Paid.</span>
        </>
      );
    }
    const [before, after] = config.headline.split(config.headlineHighlight);
    return (
      <>
        {before}
        <span className="text-accent-critical-critical">{config.headlineHighlight}</span>
        {after}
      </>
    );
  };

  return (
    <div
      className={`flex flex-col justify-center space-y-4 sm:space-y-6 ${
        config.cardAlignment === 'center' ? 'items-center text-center' : ''
      }`}
    >
      <div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-text-primary leading-tight">
          {renderHeadline()}
        </h1>
        <p
          className={`text-sm sm:text-base text-text-secondary mt-3 sm:mt-4 leading-relaxed ${
            config.cardAlignment === 'center' ? 'max-w-2xl mx-auto' : 'max-w-xl'
          }`}
        >
          {config.subtitle || TRIAL_PROMISE_COPY}
        </p>
      </div>

      {config.showBenefits !== false && config.benefits.length > 0 && (
        <div
          className={`grid gap-3 pt-2 w-full ${
            config.benefits.length === 1
              ? 'grid-cols-1 max-w-md'
              : config.benefits.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {config.benefits.map((b) => (
            <div key={b.id} className="bg-bg-surface-raised border border-border-default p-4 rounded-lg text-left">
              <p className="text-sm font-semibold text-text-primary">{b.title}</p>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">{b.description}</p>
            </div>
          ))}
        </div>
      )}

      {config.showWorkflowIllustration && (
        <div
          className={`hidden lg:block pt-3 xl:pt-4 ${
            config.cardAlignment === 'center' ? 'max-w-2xl mx-auto' : ''
          }`}
        >
          <WorkflowIllustration className="w-full max-w-xl xl:max-w-2xl" />
        </div>
      )}
    </div>
  );
};

export default VideoLandingHero;
