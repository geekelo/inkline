export default function BackButton({ onClick, children = 'Back', ariaLabel }) {
  return (
    <button type="button" className="ghost back-btn" onClick={onClick} aria-label={ariaLabel || String(children)}>
      <span aria-hidden="true">←</span>
      <span>{children}</span>
    </button>
  )
}
