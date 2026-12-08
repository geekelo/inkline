const PRESETS = {
  save: {
    idle: 'Save',
    busy: 'Saving…',
    done: 'Saved',
    error: 'Retry save',
    busyStatus: 'saving',
  },
  refresh: {
    idle: 'Refresh',
    busy: 'Refreshing…',
    done: 'Refreshed',
    error: 'Retry refresh',
    busyStatus: 'refreshing',
  },
}

export default function SyncActionButton({
  kind = 'save',
  status = 'idle',
  onClick,
  disabled = false,
  idleLabel,
  className = '',
}) {
  const preset = PRESETS[kind] || PRESETS.save
  const busyStatus = preset.busyStatus
  const label =
    status === busyStatus
      ? preset.busy
      : status === 'done' || status === 'saved' || status === 'refreshed'
        ? preset.done
        : status === 'error'
          ? preset.error
          : idleLabel || preset.idle

  const isBusy = status === busyStatus || status === 'saving' || status === 'refreshing'

  return (
    <button
      type="button"
      className={`sync-action ${kind === 'refresh' ? 'is-refresh' : 'is-save'} ${
        status === 'done' || status === 'saved' || status === 'refreshed' ? 'is-done' : ''
      } ${status === 'error' ? 'is-error' : ''} ${isBusy ? 'is-busy' : ''} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled || isBusy}
      aria-busy={isBusy}
      aria-live="polite"
    >
      {label}
    </button>
  )
}
