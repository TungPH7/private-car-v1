import { type ComponentProps } from 'react';

import { Icon } from '@/components/icon/icon';

interface TextAreaFieldProps extends ComponentProps<'textarea'> {
  label: string;
  /** Validation message, already translated. */
  error?: string | undefined;
}

// A labelled .textarea of the design system with its error below, as TextField is for an .input: the label 6px above,
// the error in bad with an icon, the field in bad while it is wrong, and the error tied to the field by aria-describedby
// (ADM-ROUT02.21–.24, ADM-ROUT04.11–.15). Its height comes from `rows`.
export function TextAreaField({ label, error, id, name, className, ...props }: TextAreaFieldProps) {
  const fieldId = id ?? name;
  const errorId = error !== undefined ? `${fieldId ?? 'field'}-error` : undefined;
  return (
    <div className="field">
      <label className="field__label" htmlFor={fieldId}>
        {label}
      </label>
      <textarea
        id={fieldId}
        name={name}
        className={className ? `textarea ${className}` : 'textarea'}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={errorId}
        {...props}
      />
      {error !== undefined ? (
        <p id={errorId} className="field__error">
          <Icon name="alertCircle" className="field__error-icon" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
