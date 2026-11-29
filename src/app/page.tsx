import { FadeIn } from '@/components/motion/fade-in';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center gap-6 px-6 py-16">
      <FadeIn>
        <p className="text-muted-foreground text-sm font-medium">ZyroCommerce</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          The jersey shop is on its way.
        </h1>
        <p className="text-muted-foreground mt-4 max-w-prose">
          The catalogue, cart and checkout arrive in the next milestones. This page confirms the
          storefront, styling and component library are wired up.
        </p>
      </FadeIn>
      <FadeIn delay={0.1}>
        <Button disabled>Shop jerseys (coming soon)</Button>
      </FadeIn>
    </main>
  );
}
