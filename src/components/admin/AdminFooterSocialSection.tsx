import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FooterSocialLink } from '../../lib/footerConfig';
import { SelectDropdown } from '../ui/SelectDropdown';

interface AdminFooterSocialSectionProps {
  socialLinks: FooterSocialLink[];
  onAdd: () => void;
  onUpdate: (id: string, field: keyof FooterSocialLink, val: any) => void;
  onRemove: (id: string) => void;
}

/**
 * Editor section for footer social media hyperlinks.
 */
export const AdminFooterSocialSection: React.FC<AdminFooterSocialSectionProps> = ({
  socialLinks,
  onAdd,
  onUpdate,
  onRemove,
}) => {
  return (
    <div className="bg-bg-surface rounded-xl p-5 border border-border-default space-y-3.5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">Social Media Hyperlinks</h3>
          <p className="text-xs text-text-secondary mt-0.5">Icon links for X, GitHub, LinkedIn, YouTube, Instagram, etc.</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="px-2.5 py-1.5 text-xs font-semibold text-accent-critical-critical hover:bg-bg-surface-raised rounded-lg cursor-pointer border-0 inline-flex items-center gap-1 transition-colors duration-120"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Social Link</span>
        </button>
      </div>

      <div className="space-y-2">
        {socialLinks.map((social) => (
          <div
            key={social.id}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-bg-surface border border-border-default"
          >
            <SelectDropdown
              value={social.platform}
              showPlaceholderOption={false}
              ariaLabel="Social platform"
              className="sm:!w-1/4 py-2"
              onChange={(val) => onUpdate(social.id, 'platform', val)}
              options={[
                { value: 'x', label: 'X / Twitter' },
                { value: 'github', label: 'GitHub' },
                { value: 'linkedin', label: 'LinkedIn' },
                { value: 'youtube', label: 'YouTube' },
                { value: 'instagram', label: 'Instagram' },
                { value: 'custom', label: 'Custom / Other' },
              ]}
            />
            <input
              type="text"
              placeholder="Accessible Label (e.g. CrestFlow on X)"
              value={social.name}
              onChange={(e) => onUpdate(social.id, 'name', e.target.value)}
              className="w-full sm:w-1/3 text-xs p-2 rounded-md border border-border-default bg-bg-surface text-text-primary outline-none focus:border-border-default"
            />
            <input
              type="text"
              placeholder="Profile URL"
              value={social.url}
              onChange={(e) => onUpdate(social.id, 'url', e.target.value)}
              className="w-full sm:w-1/3 text-xs p-2 rounded-md border border-border-default bg-bg-surface text-text-primary outline-none focus:border-border-default font-mono"
            />
            <button
              type="button"
              onClick={() => onRemove(social.id)}
              className="p-1.5 text-text-secondary hover:text-accent-critical-critical hover:bg-bg-surface-raised rounded-md cursor-pointer border-0 transition-colors ml-auto"
              title="Remove social link"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminFooterSocialSection;

