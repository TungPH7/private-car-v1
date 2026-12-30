import { type ComponentProps } from 'react';

import { Icon } from '@/components/icon/icon';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  /** A line under the field that helps to fill it in, already translated. */
  hint?: string;
  /** Validation message (e.g. react-hook-form `errors.x?.message`), already translated. */
  error?: string | undefined;
}

// A labelled .input of the design system with its error below (ADM-AUTH01.3): the label 6px above, the error in bad
// with an icon, the field in bad while it is wrong. Wired for accessibility (htmlFor/id, aria-invalid,
// aria-describedby), and made to spread react-hook-form's `register(...)` (name/onChange/onBlur/ref, React 19
// ref-as-prop): `<TextField label=… error={…} {...register('x')} />`.
export function TextField({
  label,
  hint,
  error,
  id,
  name,
  className,
  ...inputProps
}: TextFieldProps) {
  const fieldId = id ?? name;
  const hintId = hint !== undefined ? `${fieldId ?? 'field'}-hint` : undefined;
  const errorId = error !== undefined ? `${fieldId ?? 'field'}-error` : undefined;
  return (
    <div className="field">
      <label className="field__label" htmlFor={fieldId}>
        {label}
      </label>
      <input
        id={fieldId}
        name={name}
        className={className ? `input ${className}` : 'input'}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        {...inputProps}
      />
      {hint !== undefined ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error !== undefined ? (
        <p id={errorId} className="field__error">
          <Icon name="alertCircle" className="field__error-icon" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
