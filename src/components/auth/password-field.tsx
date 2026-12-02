'use client';

import { useId, useState } from 'react';

/**
 * A password input in the storefront's `.fld2` style with a Show/Hide button, so people can
 * check what they typed on a phone keyboard.
 */
export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  error,
  hint,
  name = 'password',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  error?: string | null;
  hint?: string;
  name?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const describedBy = [error ? `${id}-err` : null, hint && !error ? `${id}-hint` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="fld2">
      <label htmlFor={`${id}-input`}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          id={`${id}-input`}
          type={shown ? 'text' : 'password'}
          name={name}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={128}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          style={{ width: '100%', paddingRight: 76 }}
        />
        <button
          type="button"
          className="linkbtn"
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => {
            setShown(!shown);
          }}
          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)' }}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && !error ? (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="em" id={`${id}-err`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
