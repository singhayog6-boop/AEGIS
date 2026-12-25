import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[var(--aegis-bg)] p-8">
          <div className="max-w-md rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-6">
            <div className="mb-3 flex items-center gap-2 text-[var(--aegis-critical)]">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-base font-semibold">Workspace View Error</h2>
            </div>
            <p className="mb-4 text-sm text-[var(--aegis-text-secondary)]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-4 py-2 text-xs font-medium text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
