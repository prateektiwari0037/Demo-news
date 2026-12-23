import React from 'react';
import { Link } from 'react-router-dom';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-paper p-6">
          <div className="max-w-lg w-full bg-white border border-paper-border p-8 text-center space-y-4">
            <h1 className="text-2xl font-extrabold text-brand">
              कुछ तकनीकी त्रुटि आई है
            </h1>
            <p className="text-sm text-ink-secondary">
              क्षमा करें, यह पृष्ठ लोड नहीं हो सका। कृपया पृष्ठ को रीफ्रेश करें या मुख्य पृष्ठ पर लौटें।
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-ink text-white text-sm font-semibold hover:bg-neutral-800"
              >
                पृष्ठ रीफ्रेश करें
              </button>
              <Link
                to="/"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-4 py-2 bg-brand text-white text-sm font-semibold hover:bg-brand-dark"
              >
                मुख्य पृष्ठ
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
