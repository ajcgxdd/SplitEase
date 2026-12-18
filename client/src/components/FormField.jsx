/** Label + control + inline error message. Pass the input element as children. */
export default function FormField({ label, htmlFor, error, hint, children }) {
  return (
    <div className={`field${error ? ' field-invalid' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="field-error">{error}</p> : hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}
