/** Campo das páginas comerciais: rótulo, dica e erro ligados ao input por aria-describedby. */
export default function CommercialField({ id, label, hint, error, inputRef, ...input }) {
  const describedBy = [hint && !error ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className="wc-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={inputRef}
        className="wc-input"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        {...input}
      />
      {error ? <p className="wc-field-error" id={`${id}-error`}>{error}</p> : null}
      {hint && !error ? <p className="wc-field-hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}
