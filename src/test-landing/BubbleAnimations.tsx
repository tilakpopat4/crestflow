import React from 'react';
import { ClientsIllustration } from './ClientsIllustration';
import { InvoiceIllustration } from './InvoiceIllustration';

export { PersonalizedPortfolioPreview, ToolIntegrationsPreview } from './BubblePreviewsExtra';

/**
 * Bubble 1 preview: Minimal 2D monochrome desk scene for Clients Management.
 * Scrubbed live on scroll via GSAP ScrollTrigger.
 */
export const ClientsManagementPreview: React.FC = () => <ClientsIllustration />;

/**
 * Bubble 2 preview: Minimal 2D monochrome envelope & invoice slip for Invoice Management.
 * Scrubbed live on scroll via GSAP ScrollTrigger + DrawSVGPlugin.
 */
export const InvoiceManagementPreview: React.FC = () => <InvoiceIllustration />;
