/**
 * Spacing, radius, and shadow scales. Sites reuse a small set of spacing and
 * radius values; we recover those by frequency, merge near-duplicates, and
 * return an ascending scale. Shadows are kept verbatim, ranked by use.
 */

import type { StyleSnapshot } from './types.js';

export function spacingScale(snapshots: StyleSnapshot[]): number[] {
  const values: number[] = [];
  for (const s of snapshots) values.push(s.paddingTop, s.paddingLeft, s.marginTop, s.gap);
  const counted = countValues(values, { mergeWithin: 2, minShare: 0.004 });
  return [0, ...snapTop(counted, detectBase(counted.map((c) => c.value)), 9)];
}

export function radiusScale(snapshots: StyleSnapshot[]): number[] {
  // A radius this large is "fully rounded" (a pill or circle), commonly encoded
  // as 9999px or an absurd sentinel (e.g. 33554400px). Normalize any such value
  // to one conventional full-round token so the sentinel never pollutes the scale
  // or the numeric radius vocabulary.
  const PILL = 9999;
  const FULL = 200;
  const values = snapshots.map((s) => (s.radius >= FULL ? PILL : s.radius));
  const counted = countValues(values, { mergeWithin: 1, minShare: 0.004 });
  const hasPill = counted.some((c) => c.value >= FULL);
  return [0, ...snapTop(counted.filter((c) => c.value < FULL), 2, 6), ...(hasPill ? [PILL] : [])];
}

/** Pick a 4px or 8px base grid, whichever most of the observed values align to. */
function detectBase(values: number[]): number {
  const eligible = values.filter((v) => v >= 8);
  if (eligible.length === 0) return 4;
  const near8 = eligible.filter((v) => Math.abs(v - Math.round(v / 8) * 8) <= 1).length;
  return near8 / eligible.length >= 0.6 ? 8 : 4;
}

/** Snap each value to the nearest base multiple, pool their counts, keep the
 * `cap` most used, ascending. Keeping the most used (not the smallest) is what
 * lets a card's 24px radius or a section's 96px gap survive a page full of
 * small values. */
function snapTop(counted: Counted[], base: number, cap: number): number[] {
  const pooled = new Map<number, number>();
  for (const { value, weight } of counted) {
    const v = Math.round(value / base) * base;
    if (v > 0) pooled.set(v, (pooled.get(v) ?? 0) + weight);
  }
  return [...pooled.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, cap)
    .map(([v]) => v)
    .sort((a, b) => a - b);
}

export function shadowSet(snapshots: StyleSnapshot[]): string[] {
  const counts = new Map<string, number>();
  for (const s of snapshots) {
    if (s.shadow) counts.set(s.shadow, (counts.get(s.shadow) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([shadow]) => shadow);
}

/** Signature gradient background-images, most-used first. */
export function gradientSet(snapshots: StyleSnapshot[]): string[] {
  const counts = new Map<string, number>();
  for (const s of snapshots) {
    if (s.backgroundImage) counts.set(s.backgroundImage.trim(), (counts.get(s.backgroundImage.trim()) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g]) => g);
}

/** Content container max-widths in px, ascending: the site's layout measures.
 * Weighted by rendered width, so the few wide page wrappers outweigh a grid of
 * capped cards. */
export function containerScale(snapshots: StyleSnapshot[]): number[] {
  const boxes = snapshots.filter((s) => s.maxWidth >= 320 && s.maxWidth <= 1920);
  const counted = countValues(
    boxes.map((s) => s.maxWidth),
    { mergeWithin: 8, minShare: 0.02, weights: boxes.map((s) => Math.max(s.width, 1)) },
  );
  return counted.sort((a, b) => b.weight - a.weight).slice(0, 6).map((c) => c.value).sort((a, b) => a - b);
}

/** Distinct border widths in px, ascending (e.g. [1, 2]). */
export function borderWidthScale(snapshots: StyleSnapshot[]): number[] {
  return commonValues(snapshots.map((s) => s.borderWidth), { mergeWithin: 0, minShare: 0.01, cap: 4 });
}

interface CountOptions {
  mergeWithin: number;
  minShare: number;
  /** Per-value weights (default 1 each). */
  weights?: number[];
}

interface Counted {
  value: number;
  weight: number;
}

/** Positive values with their (weighted) use, rare ones dropped and neighbors
 * within `mergeWithin` folded into the more used of the two, ascending. */
function countValues(values: number[], { mergeWithin, minShare, weights }: CountOptions): Counted[] {
  const counts = new Map<number, number>();
  let total = 0;
  values.forEach((v, i) => {
    const r = Math.round(v);
    if (r <= 0) return;
    const w = weights?.[i] ?? 1;
    counts.set(r, (counts.get(r) ?? 0) + w);
    total += w;
  });
  if (total === 0) return [];
  const kept = [...counts.entries()].filter(([, c]) => c / total >= minShare).sort((a, b) => a[0] - b[0]);
  const merged: Counted[] = [];
  for (const [value, weight] of kept) {
    const last = merged[merged.length - 1];
    if (last && value - last.value <= mergeWithin) {
      if (weight > last.weight) last.value = value;
      last.weight += weight;
    } else merged.push({ value, weight });
  }
  return merged;
}

/** Distinct values in common use, ascending (at most `cap`, the most used). */
function commonValues(values: number[], opts: CountOptions & { cap: number }): number[] {
  return countValues(values, opts)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, opts.cap)
    .map((c) => c.value)
    .sort((a, b) => a - b);
}
