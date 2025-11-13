import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    this.setState({ error, info });
    try {
      // Prefer the exposed system logger if available
      if (typeof window !== 'undefined' && window.api && window.api.system && typeof window.api.system.addLog === 'function') {
        window.api.system.addLog('error', `${error?.message || 'Unknown error'}`, info?.componentStack || '');
      } else if (typeof window !== 'undefined' && window.api && typeof window.api.addSystemLog === 'function') {
        // fallback naming
        window.api.addSystemLog('error', `${error?.message || 'Unknown error'}`);
      } else {
        // Last resort
        console.error('ErrorBoundary caught error:', error, info);
      }
    } catch (e) {
      console.error('ErrorBoundary logging failed:', e);
    }
  }

  render() {
    if (this.state.hasError) {
      // Render a friendly fallback UI
      return (
        <div style={{ padding: 20, fontFamily: 'Inter, Arial, sans-serif' }}>
          <h2>Something went wrong.</h2>
          <p>We've logged the error and you can try reloading the app.</p>
          <details style={{ whiteSpace: 'pre-wrap' }}>
            {this.state.error && this.state.error.toString()}
            <br />
            {this.state.info?.componentStack}
          </details>
          <div style={{ marginTop: 12 }}>
            <button onClick={() => window.location.reload()} style={{ padding: '8px 12px' }}>Reload</button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
