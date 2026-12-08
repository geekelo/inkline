export default function ForceSaveButton({
  status = 'idle',
  onSave,
  disabled = false,
  idleLabel = 'Save now',
  className = '',
}) {
  const label =
    status === 'saving'
      ? 'Saving…'
      : status === 'saved'
        ? 'Saved'
        : status === 'error'
          ? 'Retry save'
          : idleLabel

  return (
    <button
      type="button"
      className={`force-save ${status === 'saved' ? 'is-saved' : ''} ${
        status === 'error' ? 'is-error' : ''
      } ${status === 'saving' ? 'is-saving' : ''} ${className}`.trim()}
      onClick={onSave}
      disabled={disabled || status === 'saving'}
      aria-busy={status === 'saving'}
      aria-live="polite"
    >
      {label}
    </button>
  )
}
