import { FadeIn } from '@/components/motion/fade-in';

/** Centred panel used by every sign-in page. */
export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
      <FadeIn>
        <div className="bg-card text-card-foreground rounded-xl border p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description ? <p className="text-muted-foreground mt-2 text-sm">{description}</p> : null}
          <div className="mt-6 flex flex-col gap-4">{children}</div>
        </div>
      </FadeIn>
    </main>
  );
}
