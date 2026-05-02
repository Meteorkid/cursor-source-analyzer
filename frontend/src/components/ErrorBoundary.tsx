import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          height: '100vh', padding: 24, background: '#1a1b1e', color: '#c1c2c5',
        }}>
          <div style={{ textAlign: 'center', maxWidth: 600 }}>
            <h2 style={{ color: '#fff', fontSize: 24, marginBottom: 12 }}>页面渲染出错</h2>
            <p style={{ color: '#909296', fontSize: 14, marginBottom: 16 }}>
              应用遇到了一个运行时错误，这可能是由于组件初始化或数据加载导致的。
            </p>
            {this.state.error && (
              <pre style={{
                background: '#25262b', color: '#ff6b6b', padding: 16, borderRadius: 8,
                fontSize: 13, textAlign: 'left', overflow: 'auto', marginBottom: 16,
              }}>
                {this.state.error.message}
              </pre>
            )}
            <button onClick={this.handleReset} style={{
              background: '#228be6', color: '#fff', border: 'none', padding: '8px 24px',
              borderRadius: 6, cursor: 'pointer', fontSize: 14,
            }}>
              重试
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
