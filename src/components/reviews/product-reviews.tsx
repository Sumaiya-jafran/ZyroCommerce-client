'use client';

import Link from 'next/link';
import { useEffect, useId, useState } from 'react';

import { useToast } from '@/components/home/toast';
import { browserApi } from '@/lib/api/browser';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import type { ProductReviews as Reviews, PublicReview } from '@/lib/catalog/types';
import type { paths } from '@/lib/api/schema';
import { cn } from '@/lib/utils';

import { reviewDate, Stars } from './stars';

type Mine =
  paths['/account/reviews/{productId}']['get']['responses'][200]['content']['application/json'];

export const BODY_MIN = 10;
export const BODY_MAX = 1000;

const STAR_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'] as const;
const STATUS_TEXT = {
  PENDING: 'Waiting for approval. The shop checks every review before it is shown.',
  APPROVED: 'Published on this page.',
  REJECTED: 'Not published. You can change it and send it again.',
} as const;

const plural = (n: number) => (n === 1 ? '1 review' : `${String(n)} reviews`);

/**
 * Reviews on the product page (R2-5, FR-R2-18 to 20): the rating summary, approved reviews with
 * "show more", and the signed-in customer's own review once an order with the jersey is
 * delivered.
 */
export function ProductReviews({
  productId,
  productName,
  slug,
  initial,
}: {
  productId: string;
  productName: string;
  slug: string;
  initial: Reviews | null;
}) {
  const [items, setItems] = useState<PublicReview[]>(initial?.items ?? []);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const summary = initial?.summary ?? null;
  const total = initial?.total ?? 0;

  async function showMore() {
    setLoadingMore(true);
    setMoreError(false);
    try {
      const { data } = await browserApi.GET('/reviews/products/{slug}', {
        params: { path: { slug }, query: { page: page + 1 } },
      });
      if (data) {
        const seen = new Set(items.map((i) => i.id));
        setItems([...items, ...data.items.filter((i) => !seen.has(i.id))]);
        setPage(page + 1);
      } else setMoreError(true);
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section id="reviews" className="rv" aria-labelledby="rv-h">
      <div className="sh">
        <div>
          <span className="lab">From verified buyers</span>
          <h2 className="disp" id="rv-h">
            Customer <em>reviews</em>
          </h2>
        </div>
      </div>
      <div className="rv-grid">
        <div className="rv-side">
          {summary && summary.count > 0 && summary.average !== null ? (
            <div className="rv-sum">
              <strong className="rv-avg">{summary.average.toFixed(1)}</strong>
              <Stars value={summary.average} size={20} />
              <span className="small">Based on {plural(summary.count)}</span>
              <ol className="rv-bars" aria-label="Reviews by stars">
                {[5, 4, 3, 2, 1].map((star) => {
                  const n = summary.stars[star - 1] ?? 0;
                  return (
                    <li key={star}>
                      <span>{star}★</span>
                      <span className="rv-bar" aria-hidden="true">
                        <i style={{ width: `${String((n / summary.count) * 100)}%` }} />
                      </span>
                      <span className="rv-n">
                        {n}
                        <span className="sr-only"> with {star} stars</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="rv-sum">
              <p className="small" style={{ margin: 0 }}>
                {initial
                  ? 'No reviews yet. Customers who receive this jersey can review it.'
                  : 'Reviews could not be loaded right now.'}
              </p>
            </div>
          )}
          <MyReview productId={productId} productName={productName} slug={slug} />
        </div>
        <div>
          {items.length > 0 ? (
            <ul className="rv-list">
              {items.map((r) => (
                <ReviewItem key={r.id} review={r} />
              ))}
            </ul>
          ) : null}
          {items.length < total ? (
            <button
              type="button"
              className="btn btn-o rv-more"
              onClick={() => void showMore()}
              disabled={loadingMore}
            >
              {loadingMore ? 'Loading…' : 'Show more reviews'}
            </button>
          ) : null}
          {moreError ? (
            <p className="small" role="alert">
              {GENERIC_ERROR}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function ReviewItem({ review }: { review: PublicReview }) {
  return (
    <li className="rv-item">
      <div className="rv-top">
        <Stars value={review.rating} />
        <span className="rv-date">{reviewDate(review.createdAt)}</span>
      </div>
      <p className="rv-body">{review.body}</p>
      <span className="rv-by">
        {review.authorName} <span className="rv-ver">Verified buyer</span>
      </span>
    </li>
  );
}

function MyReview({
  productId,
  productName,
  slug,
}: {
  productId: string;
  productName: string;
  slug: string;
}) {
  const session = useCustomerSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const [mine, setMine] = useState<{ userId: string; data: Mine } | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    browserApi
      .GET('/account/reviews/{productId}', { params: { path: { productId } } })
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setMine({ userId, data });
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, productId]);

  if (session.status === 'signedOut') {
    return (
      <p className="small rv-cta">
        Bought this jersey?{' '}
        <Link href={`/login?returnTo=${encodeURIComponent(`/products/${slug}#reviews`)}`}>
          Log in to review it
        </Link>
        .
      </p>
    );
  }
  if (!userId || failed) return null;
  const data = mine?.userId === userId ? mine.data : null;
  if (!data) return null;

  const update = (next: Mine) => {
    setMine({ userId, data: next });
    setEditing(false);
  };

  if (data.review && !editing) {
    return (
      <div className="rv-mine">
        <strong>Your review</strong>
        <Stars value={data.review.rating} />
        <p className="rv-body">{data.review.body}</p>
        <p className={cn('small', `rv-st rv-st-${data.review.status.toLowerCase()}`)}>
          {STATUS_TEXT[data.review.status]}
        </p>
        {data.canReview ? (
          <div className="rv-actions">
            <button
              type="button"
              className="linkbtn"
              onClick={() => {
                setEditing(true);
              }}
            >
              Change review
            </button>
            <DeleteReview productId={productId} onDone={update} />
          </div>
        ) : null}
      </div>
    );
  }
  if (!data.canReview) {
    return (
      <p className="small rv-cta">
        You can review this jersey once an order with it has been delivered to you.
      </p>
    );
  }
  return (
    <ReviewForm
      productId={productId}
      productName={productName}
      initial={data.review}
      onSaved={update}
      onCancel={
        data.review
          ? () => {
              setEditing(false);
            }
          : null
      }
    />
  );
}

function DeleteReview({ productId, onDone }: { productId: string; onDone: (m: Mine) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  if (!confirming) {
    return (
      <button
        type="button"
        className="linkbtn"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete
      </button>
    );
  }
  return (
    <span className="rv-confirm">
      Delete your review?{' '}
      <button
        type="button"
        className="linkbtn"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void browserApi
            .DELETE('/account/reviews/{productId}', { params: { path: { productId } } })
            .then(({ data, error }) => {
              setBusy(false);
              if (data) {
                toast('Review deleted');
                onDone(data);
              } else toast(apiMessage(error));
            });
        }}
      >
        Yes, delete
      </button>{' '}
      <button
        type="button"
        className="linkbtn"
        onClick={() => {
          setConfirming(false);
        }}
      >
        Keep it
      </button>
    </span>
  );
}

function ReviewForm({
  productId,
  productName,
  initial,
  onSaved,
  onCancel,
}: {
  productId: string;
  productName: string;
  initial: { rating: number; body: string } | null;
  onSaved: (m: Mine) => void;
  onCancel: (() => void) | null;
}) {
  const id = useId();
  const toast = useToast();
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [body, setBody] = useState(initial?.body ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const length = body.trim().length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) return setError('Choose from 1 to 5 stars.');
    if (length < BODY_MIN) return setError(`Write at least ${String(BODY_MIN)} characters.`);
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.PUT('/account/reviews/{productId}', {
        params: { path: { productId } },
        body: { rating, body: body.trim() },
      });
      if (data) {
        toast('Thanks! Your review will show once the shop approves it.');
        onSaved(data);
      } else setError(apiMessage(apiError));
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rv-form" onSubmit={(e) => void submit(e)} noValidate>
      <strong>{initial ? 'Change your review' : `Review ${productName}`}</strong>
      <fieldset className="rv-pick">
        <legend className="small">Your rating</legend>
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className={cn(star <= rating && 'is-on')}>
            <input
              type="radio"
              name={`${id}-rating`}
              value={star}
              checked={rating === star}
              onChange={() => {
                setRating(star);
              }}
            />
            <span aria-hidden="true">★</span>
            <span className="sr-only">
              {star} {star === 1 ? 'star' : 'stars'}, {STAR_WORDS[star]}
            </span>
          </label>
        ))}
        <span className="small rv-word" aria-hidden="true">
          {STAR_WORDS[rating] ?? ''}
        </span>
      </fieldset>
      <label className="small" htmlFor={`${id}-body`}>
        Your review
      </label>
      <textarea
        id={`${id}-body`}
        value={body}
        maxLength={BODY_MAX}
        rows={4}
        placeholder="How was the fit, the fabric and the delivery?"
        onChange={(e) => {
          setBody(e.target.value);
        }}
        aria-describedby={`${id}-count`}
      />
      <span id={`${id}-count`} className="small rv-count">
        {length < BODY_MIN
          ? `At least ${String(BODY_MIN)} characters`
          : `${String(length)} / ${String(BODY_MAX)}`}
      </span>
      {error ? (
        <p className="small rv-err" role="alert">
          {error}
        </p>
      ) : null}
      <p className="small" style={{ margin: 0 }}>
        Your first name and last initial show with the review. The shop approves reviews before they
        appear.
      </p>
      <div className="rv-actions">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? 'Sending…' : 'Send review'}
        </button>
        {onCancel ? (
          <button type="button" className="linkbtn" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
