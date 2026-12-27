import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#DDE4DF] rounded-xl p-8">
            <h1 className="text-xl font-bold text-[#16211B] mb-2">
              시스템 처리 중 오류가 발생했습니다
            </h1>
            <p className="text-sm text-[#526058] leading-relaxed mb-6">
              잠시 후 다시 시도하거나 페이지를 새로고침해 주세요.
            </p>
            <div className="bg-[#EFF3F0] border border-[#DDE4DF] rounded-lg p-3 text-xs font-mono text-[#526058] break-all mb-6">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-medium rounded-lg hover:bg-[#164634] transition-colors"
            >
              새로고침
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
