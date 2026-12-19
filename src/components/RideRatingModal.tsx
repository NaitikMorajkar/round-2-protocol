import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { RideRequest } from '../types';
import { useApp } from '../context/AppContext';

interface RideRatingModalProps {
  request: RideRequest | null;
  driverName: string;
  onClose: () => void;
}

export function RideRatingModal({
  request,
  driverName,
  onClose,
}: RideRatingModalProps) {
  const { submitRating } = useApp();
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  if (!request) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await submitRating(request.id, score, comment);
    if (!res.ok) {
      setError(res.error || 'Could not submit rating.');
      return;
    }
    setComment('');
    setScore(5);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Rate completed ride"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl surface-card shadow-2xl overflow-hidden animate-enter"
      >
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/8 dark:border-white/8">
          <h2 className="font-display text-lg font-bold tracking-tight">Rate your ride</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rating dialog"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <p className="text-sm text-[#525B65] dark:text-[#98A2AE]">
              How was your trip with{' '}
              <span className="font-semibold text-[#101418] dark:text-[#F3F5F7]">
                {driverName}
              </span>
              ?
            </p>
            <p className="text-xs text-[#707A85] dark:text-[#7E8995] mt-1">
              {request.pickup.name} → {request.destination.name}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setScore(n)}
                aria-label={`Rate ${n} stars`}
                className="p-1.5 rounded-xl hover:bg-emerald-500/10 cursor-pointer transition-transform active:scale-90"
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    n <= score
                      ? 'fill-emerald-500 text-emerald-500'
                      : 'text-[#C8CDD3] dark:text-[#3A434E]'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 font-mono text-sm font-bold tabular-nums">
              {score}/5
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">
              Comment (optional)
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Punctual pickup, smooth drive..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[#525B65] hover:text-[#101418] dark:text-[#98A2AE] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            >
              Submit Rating
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
