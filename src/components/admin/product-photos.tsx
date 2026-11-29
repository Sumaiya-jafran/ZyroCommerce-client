'use client';

import { useRef, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { moveItem } from '@/lib/admin/forms';
import type { AdminImage, AdminProduct } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';

import { TextField } from './field';

export const MAX_PHOTOS = 12;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
/** The API's hard limit; the shop setting (default 5 MB) is checked by the API. */
const HARD_LIMIT_BYTES = 10_000_000;

type Message = { tone: 'error' | 'success'; text: string } | null;

/** Upload, order, describe and remove product photos. The first photo is the main one. */
export function ProductPhotos({
  product,
  onChange,
}: {
  product: AdminProduct;
  onChange: (product: AdminProduct) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [altText, setAltText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const images = product.images;
  const full = images.length >= MAX_PHOTOS;

  async function run(
    action: () => Promise<{ data?: AdminProduct; error?: unknown }>,
    done?: string,
  ) {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await action();
      if (data) {
        onChange(data);
        if (done) setMessage({ tone: 'success', text: done });
        return true;
      }
      setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
    return false;
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setMessage({ tone: 'error', text: 'Choose a photo first.' });
      return;
    }
    if (!ACCEPT.split(',').includes(file.type)) {
      setMessage({ tone: 'error', text: 'Upload a JPEG, PNG, WebP or AVIF photo.' });
      return;
    }
    if (file.size > HARD_LIMIT_BYTES) {
      setMessage({ tone: 'error', text: 'The photo is too large.' });
      return;
    }
    const description = (altText.trim() || product.name).slice(0, 200);
    if (description.length < 3) {
      setMessage({ tone: 'error', text: 'Describe the photo in a few words.' });
      return;
    }
    const body = new FormData();
    body.append('altText', description);
    body.append('file', file);
    const ok = await run(
      () =>
        browserApi.POST('/admin/catalog/products/{id}/images', {
          params: { path: { id: product.id } },
          // openapi-fetch sends FormData as is, and the browser sets the multipart boundary.
          body: body as never,
        }),
      'Photo added.',
    );
    if (ok) {
      setAltText('');
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  const arrange = (ordered: AdminImage[], primaryId: string) =>
    run(() =>
      browserApi.PUT('/admin/catalog/products/{id}/images/arrangement', {
        params: { path: { id: product.id } },
        body: { imageIds: ordered.map((i) => i.id), primaryId },
      }),
    );

  const primaryId = images.find((i) => i.isPrimary)?.id ?? images[0]?.id ?? '';

  return (
    <section
      aria-labelledby="photos-heading"
      className="bg-background flex flex-col gap-4 rounded-lg border p-4"
    >
      <div>
        <h2 id="photos-heading" className="font-semibold">
          Photos
        </h2>
        <p className="text-muted-foreground text-sm">
          Up to {MAX_PHOTOS} photos. They are resized to at most 1600 pixels and saved as WebP. The
          main photo is shown in the shop list.
        </p>
      </div>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      {images.length > 0 ? (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, index) => (
            <li key={image.id} className="flex flex-col gap-2 rounded-md border p-2">
              {/* The API already serves resized WebP; admin previews skip the optimiser. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.altText}
                width={image.width}
                height={image.height}
                className="bg-muted aspect-square w-full rounded object-cover"
              />
              {image.id === primaryId ? (
                <span className="text-xs font-medium">Main photo</span>
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void arrange(images, image.id)}
                >
                  Make main
                </Button>
              )}
              <div className="flex gap-1">
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy || index === 0}
                  aria-label={`Move photo ${String(index + 1)} earlier`}
                  onClick={() => void arrange(moveItem(images, index, -1), primaryId)}
                >
                  ← Earlier
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy || index === images.length - 1}
                  aria-label={`Move photo ${String(index + 1)} later`}
                  onClick={() => void arrange(moveItem(images, index, 1), primaryId)}
                >
                  Later →
                </Button>
              </div>
              <AltTextEditor
                image={image}
                disabled={busy}
                onSave={(text) =>
                  run(
                    () =>
                      browserApi.PATCH('/admin/catalog/images/{id}', {
                        params: { path: { id: image.id } },
                        body: { altText: text },
                      }),
                    'Description saved.',
                  )
                }
              />
              {confirmDelete === image.id ? (
                <div className="flex flex-wrap items-center gap-1 text-xs">
                  <span>Remove this photo?</span>
                  <Button
                    size="xs"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => {
                      setConfirmDelete(null);
                      void run(
                        () =>
                          browserApi.DELETE('/admin/catalog/images/{id}', {
                            params: { path: { id: image.id } },
                          }),
                        'Photo removed.',
                      );
                    }}
                  >
                    Remove
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => {
                      setConfirmDelete(null);
                    }}
                  >
                    Keep
                  </Button>
                </div>
              ) : (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setConfirmDelete(image.id);
                  }}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">
          No photos yet. Add at least one before publishing.
        </p>
      )}

      {full ? (
        <p className="text-muted-foreground text-sm">This product has the most photos allowed.</p>
      ) : (
        <form
          onSubmit={(e) => void upload(e)}
          className="flex flex-col gap-3 rounded-md border p-3"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="photo-file" className="text-sm font-medium">
              Photo
            </label>
            <input
              ref={fileInput}
              id="photo-file"
              type="file"
              accept={ACCEPT}
              className="text-sm file:mr-3 file:rounded-md file:border file:bg-transparent file:px-3 file:py-2"
            />
          </div>
          <TextField
            id="photo-alt"
            label="Description"
            hint="What the photo shows, for people using screen readers. Blank uses the product name."
            maxLength={200}
            value={altText}
            onChange={(e) => {
              setAltText(e.target.value);
            }}
          />
          <Button type="submit" size="sm" className="self-start" disabled={busy}>
            {busy ? 'Working…' : 'Upload photo'}
          </Button>
        </form>
      )}
    </section>
  );
}

function AltTextEditor({
  image,
  disabled,
  onSave,
}: {
  image: AdminImage;
  disabled: boolean;
  onSave: (text: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(image.altText);
  const id = `alt-${image.id.slice(0, 8)}`;

  if (!editing) {
    return (
      <button
        type="button"
        className="text-muted-foreground line-clamp-2 text-left text-xs underline-offset-2 hover:underline"
        onClick={() => {
          setText(image.altText);
          setEditing(true);
        }}
      >
        {image.altText}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium">
        Description
      </label>
      <input
        id={id}
        className="border-input bg-background rounded border px-2 py-1 text-sm"
        maxLength={200}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
      />
      <div className="flex gap-1">
        <Button
          size="xs"
          disabled={disabled || text.trim().length < 3}
          onClick={() =>
            void onSave(text.trim()).then((ok) => {
              if (ok) setEditing(false);
            })
          }
        >
          Save
        </Button>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => {
            setEditing(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
