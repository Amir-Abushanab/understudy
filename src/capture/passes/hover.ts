/**
 * Hover pass (§10 step 7). Hover each safe interactive element, then move away so
 * the hover-out transition is also observed. Target selection and all safety
 * constraints live in capture/safety.ts.
 */

import type { Page } from 'playwright';
import type { PassOptions, PassResult } from '../types.js';
import { collectSafeTargets } from '../safety.js';

const MAX_HOVER_TARGETS = 16;

export async function runHoverPass(page: Page, opts: PassOptions): Promise<PassResult> {
  const targets = await collectSafeTargets(page, 'hover', MAX_HOVER_TARGETS);
  let done = 0;
  for (const target of targets) {
    if (Date.now() >= opts.deadline) break;
    done++;
    await page.mouse.move(target.x, target.y);
    await page.waitForTimeout(opts.settleMs);
    await page.mouse.move(2, 2); // move away to trigger the hover-out
    await page.waitForTimeout(Math.min(opts.settleMs, 120));
  }
  return { done, planned: targets.length };
}
