import React from 'react';
import { IntegrationsIllustration } from './IntegrationsIllustration';
import { PortfolioIllustration } from './PortfolioIllustration';

/**
 * Bubble 3 preview: Minimal 2D monochrome folder & fanning sheets for Personalized Portfolio.
 * Scrubbed live on scroll via GSAP ScrollTrigger + DrawSVGPlugin.
 */
export const PersonalizedPortfolioPreview: React.FC = () => <PortfolioIllustration />;

/**
 * Bubble 4 preview: Minimal 2D monochrome Drive (1.3x), WhatsApp (1.0x), and Gmail (1.3x).
 * Scrubbed live on scroll via GSAP ScrollTrigger + DrawSVGPlugin.
 */
export const ToolIntegrationsPreview: React.FC = () => <IntegrationsIllustration />;
