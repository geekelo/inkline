import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    console.error('Inkline crashed:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="shell home auth-gate error-boundary">
          <header className="hero">
            <p className="brand">Inkline</p>
            <h1>Something went wrong</h1>
            <p className="sub">The last action hit a bad state. Reload to continue.</p>
            <pre className="error-boundary-detail">{String(this.state.error?.message || this.state.error)}</pre>
            <div className="hero-actions">
              <button type="button" className="primary" onClick={() => window.location.reload()}>
                Reload
              </button>
              <button
                type="button"
                className="ghost"
                onClick={() => this.setState({ error: null })}
              >
                Try continue
              </button>
            </div>
          </header>
        </div>
      )
    }

    return this.props.children
  }
}
