export default function ForceSaveButton({ status = 'idle', onSave, disabled = false }) {
  const label =
    status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : status === 'error' ? 'Retry save' : 'Save now'

  return (
    <button
      type="button"
      className={`force-save ${status === 'saved' ? 'is-saved' : ''} ${status === 'error' ? 'is-error' : ''}`}
      onClick={onSave}
      disabled={disabled || status === 'saving'}
      aria-live="polite"
    >
      {label}
    </button>
  )
}
