/**
 * Click pass (§10 step 7). Click safe targets only. "Safe" is defined in
 * capture/safety.ts: never a form control, submit button, off-origin link, or
 * anything whose text/label reads as destructive or transactional. The
 * off-origin navigation guard is a second line of defense if a click still tries
 * to navigate away.
 */

import type { Page } from 'playwright';
import type { PassOptions, PassResult } from '../types.js';
import { collectSafeTargets } from '../safety.js';

const MAX_CLICK_TARGETS = 8;

export async function runClickPass(page: Page, opts: PassOptions): Promise<PassResult> {
  const targets = await collectSafeTargets(page, 'click', MAX_CLICK_TARGETS);
  // A click must never leave the page: a button inside a link would follow it and
  // tear down the page and the motion recorded so far. Cancel link activation
  // in the page for the length of the pass (aborting the navigation request
  // instead leaves Chrome's error page in its place). A script that sets
  // location itself is caught by the session, which keeps the motion recorded
  // before this pass.
  await page.evaluate(() => {
    const stop = (e: Event): void => {
      const t = e.target as Element | null;
      if (t && typeof t.closest === 'function' && t.closest('a[href]')) e.preventDefault();
    };
    (window as unknown as Record<string, unknown>).__understudyHold = stop;
    document.addEventListener('click', stop, true);
  });
  let done = 0;
  for (const target of targets) {
    if (Date.now() >= opts.deadline) break;
    done++;
    try {
      await page.mouse.click(target.x, target.y, { delay: 20 });
    } catch {
      // A target may have moved or been covered; skip it rather than fail the run.
    }
    await page.waitForTimeout(opts.settleMs);
  }
  await page
    .evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      if (typeof w.__understudyHold === 'function') document.removeEventListener('click', w.__understudyHold as EventListener, true);
    })
    .catch(() => undefined);
  return { done, planned: targets.length };
}
