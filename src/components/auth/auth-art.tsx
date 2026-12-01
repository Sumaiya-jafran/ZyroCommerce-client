'use client';

import { motion, useReducedMotion } from 'framer-motion';
import Image from 'next/image';

// Decorative brand art shipped with the theme (public/demo/twelfth), not catalogue data.
const FRONT = '/demo/twelfth/buriganga-home.webp';
const BACK = '/demo/twelfth/buriganga-home-back-12.webp';

/** The slowly turning jersey on the log in and sign up art panel. */
export function AuthArt() {
  const reduce = useReducedMotion();
  return (
    <div className="flip" aria-hidden="true">
      <motion.div
        className="flip-in"
        animate={reduce ? { rotateY: 0 } : { rotateY: [0, 0, 180, 180, 360] }}
        transition={
          reduce
            ? { duration: 0 }
            : {
                duration: 9,
                times: [0, 0.38, 0.5, 0.88, 1],
                ease: [0.7, 0, 0.3, 1],
                repeat: Infinity,
              }
        }
      >
        <div className="face">
          <Image src={FRONT} alt="" fill sizes="(max-width: 900px) 34vw, 28vw" priority />
        </div>
        <div className="face back-face">
          <Image src={BACK} alt="" fill sizes="(max-width: 900px) 34vw, 28vw" />
        </div>
      </motion.div>
    </div>
  );
}
