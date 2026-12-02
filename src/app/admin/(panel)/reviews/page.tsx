import type { Metadata } from 'next';

import { ReviewModeration } from '@/components/admin/review-moderation';

export const metadata: Metadata = { title: 'Reviews' };

export default function AdminReviewsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Reviews</h1>
      <ReviewModeration />
    </main>
  );
}
