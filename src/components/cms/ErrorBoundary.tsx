import React, { Component, ReactNode } from 'react';
import { extractFriendlyFirebaseError } from '../../firebase.ts';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: extractFriendlyFirebaseError(error),
    };
  }

  public componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="site-container py-20 space-y-4">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Something went wrong</h1>
          <p className="text-sm text-[var(--text-body)] max-w-xl leading-relaxed">
            {this.state.message || 'An unexpected error occurred while rendering this view.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
