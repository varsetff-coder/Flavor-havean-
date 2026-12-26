import { Component, ErrorInfo, ReactNode } from 'react';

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
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#1B1404] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E0D2] rounded-3xl p-8 text-center space-y-4">
            <h1 className="font-display font-bold text-2xl text-[#B91C1C]">
              দুঃখিত, একটি সমস্যা হয়েছে
            </h1>
            <p className="text-sm text-[#5A5243] leading-relaxed">
              অনুগ্রহ করে পেজটি আবার লোড করুন। ডেটাবেস সংযোগে সমস্যা হলে কিছুক্ষণ পর
              চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold cursor-pointer"
            >
              পেজ রিলোড করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
