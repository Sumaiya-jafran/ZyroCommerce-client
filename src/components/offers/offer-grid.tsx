'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

import { staggerParent } from '@/components/home/reveal';

/** The offer page's product grid; cards rise in as it scrolls into view. */
export function OfferGrid({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="bs ofb-grid"
      variants={staggerParent}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
    >
      {children}
    </motion.div>
  );
}
