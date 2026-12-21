import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Vault ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
          style={{ backgroundColor: 'var(--vault-bg)', color: 'var(--vault-text-primary)' }}
        >
          <p className="text-base font-semibold">{this.props.fallbackTitle ?? 'Something went wrong'}</p>
          <p className="max-w-md text-sm" style={{ color: 'var(--vault-text-muted)' }}>
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="vault-interactive rounded-lg px-4 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: 'var(--vault-accent)' }}
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
