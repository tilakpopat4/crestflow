import React from 'react';
import { GsapVideoPersonaIcon } from './GsapVideoPersonaIcon';
import { GsapCoderPersonaIcon } from './GsapCoderPersonaIcon';
import { GsapDesignPersonaIcon } from './GsapDesignPersonaIcon';
import { GsapStudioPersonaIcon } from './GsapStudioPersonaIcon';
import { GsapUnicornPersonaIcon } from './GsapUnicornPersonaIcon';

export type OnboardingCategoryId = 'video' | 'design' | 'code' | 'studio' | 'unicorn';

export interface OnboardingCategoryOption {
  id: OnboardingCategoryId;
  label: string;
  subtitle: string;
  defaultRole: string;
}

export const ONBOARDING_CATEGORIES: readonly OnboardingCategoryOption[] = [
  { id: 'video', label: 'Video & Motion', subtitle: 'Edits & Reels', defaultRole: 'Video Editor' },
  { id: 'design', label: 'Design & Visuals', subtitle: 'UI & Brand', defaultRole: 'UI/UX Designer' },
  { id: 'code', label: 'Code & Digital', subtitle: 'Web & Apps', defaultRole: 'Web Developer' },
  { id: 'studio', label: 'Strategy & Studio', subtitle: 'Consulting & Copy', defaultRole: 'Consultant' },
  { id: 'unicorn', label: 'Other', subtitle: 'Multi-Craft', defaultRole: 'Other' },
];

interface CategoryPersonaIconProps {
  categoryId: OnboardingCategoryId;
  isHovered: boolean;
  isSelected: boolean;
}

/**
 * Animated monochrome placeholder icons for the 5 onboarding categories.
 * Animates smoothly on hover when browsing, then locks into a single active signature state once chosen.
 */
export const CategoryPersonaIcon: React.FC<CategoryPersonaIconProps> = ({
  categoryId,
  isHovered,
  isSelected,
}) => {
  if (categoryId === 'video') {
    return <GsapVideoPersonaIcon isHovered={isHovered} isSelected={isSelected} />;
  }

  if (categoryId === 'design') {
    return <GsapDesignPersonaIcon isHovered={isHovered} isSelected={isSelected} />;
  }

  if (categoryId === 'code') {
    return <GsapCoderPersonaIcon isHovered={isHovered} isSelected={isSelected} />;
  }

  if (categoryId === 'studio') {
    return <GsapStudioPersonaIcon isHovered={isHovered} isSelected={isSelected} />;
  }

  return <GsapUnicornPersonaIcon isHovered={isHovered} isSelected={isSelected} />;
};
