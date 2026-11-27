import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#1b1612] text-[#faf6ef] p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#272019] border border-amber-200/15 p-8 text-center shadow-2xl">
            <h1 className="font-display text-3xl font-semibold text-amber-100 mb-3">
              Something Interrupted the Garden
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-amber-300 text-stone-950 text-sm font-semibold hover:bg-amber-200 transition-colors cursor-pointer"
            >
              Reload Garden
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
