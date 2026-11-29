'use client';

import { motion, type Variants } from 'framer-motion';

const EASE = [0.2, 0.7, 0.2, 1] as const;

/** Fades and lifts its children into place the first time they scroll into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  as = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li';
}) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </Tag>
  );
}

/** For lists whose items come in one after another. */
export const staggerParent: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.06 } },
};

export const riseChild: Variants = {
  hidden: { opacity: 0, y: 24 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

export const dropChild: Variants = {
  hidden: { opacity: 0, y: -40, rotate: -6 },
  shown: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.8, ease: EASE } },
};

export { EASE };
