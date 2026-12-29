import { Ionicons } from '@expo/vector-icons';
import React, { useId, useState } from 'react';

import { useAppLocale } from '@/hooks/useAppLocale';
import type { ProfileHeroProps, ProfileSectionProps } from './ProfileComponents';
import '@/features/web/profile.css';

export type { ProfileHeroProps, ProfileSectionProps } from './ProfileComponents';

export function ProfileHero({
  fullName, email, educationSummary, fieldOfStudy, photoUrl, initials,
  completionPercentage, completionLabel, profileStrength, strengthNote,
  strengthCompletedBadge, isEditing, editLabel, doneEditingLabel, voiceLabel,
  photoActionLabel, onAvatarPress, onEditToggle, onVoicePress, photoControlsSlot,
}: ProfileHeroProps): React.JSX.Element {
  const locale = useAppLocale();
  const id = useId();
  const [showStrength, setShowStrength] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const percentage = profileStrength?.enrichment_percentage ?? completionPercentage;
  const clampedPct = Number.isFinite(percentage)
    ? Math.max(0, Math.min(100, Math.round(percentage))) : 0;
  const completed = profileStrength?.section_breakdown.filter((section) => section.completed) ?? [];
  const suggestions = (profileStrength?.suggestions ?? []).slice(0, 2);

  return (
    <section className="desk-profile-hero" dir={locale.direction} aria-labelledby={`${id}-name`}>
      <div className="desk-profile-identity">
        <button type="button" className="desk-profile-avatar" aria-label={photoActionLabel} onClick={onAvatarPress}>
          {photoUrl && photoUrl !== failedPhotoUrl ? (
            <img src={photoUrl} alt={fullName} onError={() => setFailedPhotoUrl(photoUrl)} />
          ) : <span className="desk-profile-initials" aria-hidden="true">{initials}</span>}
          <span className="desk-profile-camera" aria-hidden="true"><Ionicons name="camera-outline" size={17} color="currentColor" /></span>
        </button>
        <div className="desk-profile-bio">
          <h2 id={`${id}-name`}><bdi>{fullName || '—'}</bdi></h2>
          <p className="desk-profile-email"><bdi>{email}</bdi></p>
          {educationSummary ? <p className="desk-profile-education">{educationSummary}</p> : null}
          {fieldOfStudy ? <p className="desk-profile-field">{fieldOfStudy}</p> : null}
        </div>
      </div>

      <div className="desk-profile-strength">
        <button type="button" className="desk-profile-strength-toggle" aria-label={completionLabel}
          aria-expanded={showStrength} aria-controls={`${id}-strength`} onClick={() => setShowStrength((value) => !value)}>
          <span className="desk-profile-strength-title">{completionLabel}
            {strengthCompletedBadge ? <span className="desk-profile-count">{strengthCompletedBadge}</span> : null}
          </span>
          <strong>{clampedPct}%</strong>
          <span aria-hidden="true"><Ionicons name={showStrength ? 'chevron-up' : 'chevron-down'} size={16} color="currentColor" /></span>
        </button>
        <progress className="desk-profile-progress" value={clampedPct} max={100} aria-label={completionLabel}>{clampedPct}%</progress>
        <div id={`${id}-strength`} className="desk-profile-strength-details" hidden={!showStrength}>
          {strengthNote ? <p>{strengthNote}</p> : null}
          {completed.length > 0 ? (
            <ul className="desk-profile-completed">
              {completed.map((section) => (
                <li key={section.id}><span aria-hidden="true"><Ionicons name="checkmark-circle" size={14} color="currentColor" /></span>
                  {locale.language === 'ar' ? section.label_ar : section.label_en}
                </li>
              ))}
            </ul>
          ) : null}
          {!isEditing && suggestions.length > 0 ? (
            <ul className="desk-profile-suggestions">
              {suggestions.map((suggestion) => (
                <li key={`${suggestion.section}-${suggestion.field}`}>
                  <button type="button" onClick={onEditToggle}>
                    <span aria-hidden="true"><Ionicons name="add-circle-outline" size={17} color="currentColor" /></span>
                    {locale.language === 'ar' ? suggestion.label_ar : suggestion.label_en}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {photoControlsSlot != null ? <div className="desk-profile-photo-controls">{photoControlsSlot}</div> : null}
      <div className="desk-profile-actions">
        <button type="button" className="desk-action solid" onClick={onEditToggle}>
          <span aria-hidden="true"><Ionicons name={isEditing ? 'checkmark-done-outline' : 'create-outline'} size={18} color="currentColor" /></span>
          {isEditing ? doneEditingLabel : editLabel}
        </button>
        {onVoicePress ? <button type="button" className="desk-action" onClick={onVoicePress}>
          <span aria-hidden="true"><Ionicons name="mic-outline" size={18} color="currentColor" /></span>{voiceLabel}
        </button> : null}
      </div>
    </section>
  );
}

export function ProfileSection({ title, icon, actionLabel, onActionPress, children }: ProfileSectionProps): React.JSX.Element {
  const locale = useAppLocale();
  const id = useId();
  return (
    <section className="desk-profile-section" dir={locale.direction} aria-labelledby={id}>
      <header className="desk-profile-section-header">
        <div className="desk-profile-section-title">
          {icon ? <span className="desk-profile-section-icon" aria-hidden="true"><Ionicons name={icon} size={19} color="currentColor" /></span> : null}
          <h2 id={id}>{title}</h2>
        </div>
        {actionLabel && onActionPress ? <button type="button" className="desk-action compact" onClick={onActionPress}>{actionLabel}</button> : null}
      </header>
      <div className="desk-profile-section-body">{children}</div>
    </section>
  );
}
