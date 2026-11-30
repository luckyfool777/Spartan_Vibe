import { useState, type ComponentPropsWithoutRef, type SubmitEvent } from 'react';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function validationMessage(field: Field) {
  const { validity } = field;
  const name = field.getAttribute('aria-label') || field.labels?.[0]?.textContent?.trim();
  if (validity.valueMissing) return name ? `${name} is required.` : 'Fill in this field.';
  if (validity.typeMismatch && field instanceof HTMLInputElement) {
    if (field.type === 'email') return 'Enter a valid email address, such as name@sjsu.edu.';
    if (field.type === 'url') return 'Enter a valid website address.';
  }
  if (validity.patternMismatch && field.id === 'account-username') return 'Use 3–24 letters, numbers, or underscores for your username.';
  if (validity.tooShort && 'minLength' in field) return `${name || 'This field'} must be at least ${field.minLength} characters.`;
  if (validity.tooLong && 'maxLength' in field) return `${name || 'This field'} must be ${field.maxLength} characters or fewer.`;
  return name ? `Enter a valid value for ${name.toLowerCase()}.` : 'Enter a valid value.';
}

export function EnglishForm({ children, onSubmit, onInput, ...props }: ComponentPropsWithoutRef<'form'>) {
  const [message, setMessage] = useState('');

  function submit(event: SubmitEvent<HTMLFormElement>) {
    const field = event.currentTarget.querySelector<Field>('input:invalid, select:invalid, textarea:invalid');
    if (field) {
      event.preventDefault();
      setMessage(validationMessage(field));
      field.focus();
      return;
    }
    setMessage('');
    onSubmit?.(event);
  }

  return <form {...props} noValidate onSubmit={submit} onInput={event => { setMessage(''); onInput?.(event); }}>
    {message && <p role="alert" className="mb-2 w-full rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700">{message}</p>}
    {children}
  </form>;
}
