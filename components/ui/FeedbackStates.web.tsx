import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useId, useRef } from 'react';
import { TextInput } from 'react-native';

import { useAppLocale } from '@/hooks/useAppLocale';
import type { ConfirmationDialogProps, EmptyStateProps, ErrorStateProps, FormFieldProps } from './FeedbackStates';
import '@/features/web/profile.css';

export type { ConfirmationDialogProps, EmptyStateProps, ErrorStateProps, FormFieldProps } from './FeedbackStates';

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps): React.JSX.Element {
  const locale = useAppLocale();
  const id = useId();
  return (
    <section className="desk-feedback" dir={locale.direction} aria-labelledby={id}>
      <div role="status" aria-live="polite" aria-atomic="true">
        <span className="desk-feedback-icon" aria-hidden="true"><Ionicons name={icon} size={26} color="currentColor" /></span>
        <h2 id={id}>{title}</h2>
        <p>{description}</p>
      </div>
      {actionLabel && onAction ? <button type="button" className="desk-action" onClick={onAction}>{actionLabel}</button> : null}
    </section>
  );
}

export function ErrorState({ title, message, retryLabel, onRetry }: ErrorStateProps): React.JSX.Element {
  const locale = useAppLocale();
  const id = useId();
  return (
    <section className="desk-feedback desk-feedback-error" dir={locale.direction} aria-labelledby={id}>
      <div role="alert" aria-atomic="true">
        <span className="desk-feedback-icon" aria-hidden="true"><Ionicons name="alert-circle-outline" size={26} color="currentColor" /></span>
        <h2 id={id}>{title}</h2>
        <p>{message}</p>
      </div>
      {retryLabel && onRetry ? <button type="button" className="desk-action" onClick={onRetry}>
        <span aria-hidden="true"><Ionicons name="refresh" size={17} color="currentColor" /></span>{retryLabel}
      </button> : null}
    </section>
  );
}

export function LoadingSkeleton({ rows = 2 }: { readonly rows?: number }): React.JSX.Element {
  const locale = useAppLocale();
  return (
    <div className="desk-feedback-loading" dir={locale.direction}>
      <p role="status" aria-live="polite" aria-atomic="true" className="desk-feedback-loading-label">
        <span className="desk-feedback-spinner" aria-hidden="true" />
        {locale.language === 'ar' ? 'جارٍ تحميل المحتوى…' : 'Loading content…'}
      </p>
      <div aria-hidden="true" className="desk-feedback-skeletons">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="desk-feedback-skeleton"><span /><span /><span /></div>
        ))}
      </div>
    </div>
  );
}

export function FormField({ label, required = false, optionalTag, helperText, errorText, style, ...rest }: FormFieldProps): React.JSX.Element {
  const locale = useAppLocale();
  const generatedId = useId();
  const id = rest.id ?? rest.nativeID ?? generatedId;
  const descriptionId = `${generatedId}-description`;
  return (
    <div className="desk-feedback-field" dir={locale.direction}>
      <div className="desk-feedback-field-label">
        <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
        {!required && optionalTag ? <span>{optionalTag}</span> : null}
      </div>
      <div className={`desk-feedback-input${errorText ? ' has-error' : ''}`}>
        {/* Keep the native input adapter so every TextInput prop and event retains its contract. */}
        <TextInput
          nativeID={id}
          accessibilityLabel={label}
          aria-required={required}
          aria-invalid={Boolean(errorText)}
          aria-describedby={errorText || helperText ? descriptionId : undefined}
          placeholderTextColor="#536d73"
          style={[
            { minHeight: 46, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15,
              color: '#163438', backgroundColor: 'transparent', textAlign: locale.textAlignStart,
              writingDirection: locale.direction },
            style,
          ]}
          {...rest}
        />
      </div>
      {errorText ? <p id={descriptionId} className="desk-feedback-field-error" role="alert">{errorText}</p>
        : helperText ? <p id={descriptionId} className="desk-feedback-field-help">{helperText}</p> : null}
    </div>
  );
}

export function ConfirmationDialog({
  visible, title, message, confirmLabel, cancelLabel, destructive = false,
  busy = false, onConfirm, onCancel,
}: ConfirmationDialogProps): React.JSX.Element {
  const locale = useAppLocale();
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (visible && !dialog.open) dialog.showModal();
    if (!visible && dialog.open) dialog.close();
    return () => { if (dialog.open) dialog.close(); };
  }, [visible]);

  return (
    <dialog ref={dialogRef} className="desk-feedback-dialog" dir={locale.direction}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`} aria-modal="true"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id={`${id}-title`}>{title}</h2>
      <p id={`${id}-message`}>{message}</p>
      <p className="desk-feedback-dialog-status" role="status" aria-live="polite">
        {busy ? (locale.language === 'ar' ? 'جارٍ تنفيذ الإجراء…' : 'Working on your request…') : null}
      </p>
      <div className="desk-feedback-dialog-actions">
        <button type="button" className="desk-action" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className={`desk-action solid${destructive ? ' danger' : ''}`}
          disabled={busy} aria-busy={busy} onClick={onConfirm}>
          {busy ? <span className="desk-feedback-spinner" aria-hidden="true" /> : null}{confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
