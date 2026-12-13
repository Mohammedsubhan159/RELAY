import { Link } from 'react-router-dom';
import { ArrowLeft, Zap } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="text-center space-y-5">
        <div className="w-16 h-16 bg-brand-100 rounded-2xl flex items-center justify-center mx-auto">
          <Zap className="w-8 h-8 text-brand-600" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-surface-900">404</h1>
          <p className="text-surface-500 mt-1">Page not found</p>
        </div>
        <Link to="/" className="btn-primary inline-flex">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
