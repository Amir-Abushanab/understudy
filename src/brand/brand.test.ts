/**
 * Brand analyzer tests (browser-free): synthetic computed-style snapshots must
 * recover the expected palette roles, mode, type roles, and scales.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { StyleSnapshot } from './types.js';
import { assembleBrand } from './index.js';
import { extractColors, luminance, parseColor, mergePalette } from './color.js';
import { radiusScale, spacingScale, containerScale } from './scale.js';
import { extractTypography } from './typography.js';

test('scale: a fully-rounded pill radius normalizes to 9999, not a sentinel', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 20; i++) s.push(snap({ radius: 8, area: 400 }));
  for (let i = 0; i < 12; i++) s.push(snap({ radius: 33554400, area: 400 })); // "fully round" sentinel
  const radii = radiusScale(s);
  assert.ok(radii.includes(8), 'real corner radius kept');
  assert.ok(radii.includes(9999), 'the pill normalizes to a 9999 full-round token');
  assert.ok(!radii.some((r) => r > 9999), 'the absurd sentinel is gone from the scale');
});

test('scale: a card radius used a fair amount survives a page full of small radii', () => {
  const s: StyleSnapshot[] = [];
  for (const r of [2, 4, 6, 8, 10, 12, 14]) for (let i = 0; i < 30; i++) s.push(snap({ radius: r }));
  for (let i = 0; i < 40; i++) s.push(snap({ radius: 24 }));
  const radii = radiusScale(s);
  assert.ok(radii.includes(24), `24 kept: ${radii}`);
  assert.ok(radii.length <= 8, 'still a short scale');
});

test('scale: large section spacing survives many small paddings', () => {
  const s: StyleSnapshot[] = [];
  for (const v of [4, 8, 12, 16, 20, 24, 32, 40, 48]) for (let i = 0; i < 20; i++) s.push(snap({ paddingTop: v }));
  for (let i = 0; i < 40; i++) s.push(snap({ marginTop: 96 }));
  assert.ok(spacingScale(s).includes(96), `96 kept: ${spacingScale(s)}`);
});

test('scale: wide page wrappers outweigh a grid of capped cards', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 30; i++) s.push(snap({ maxWidth: 400, width: 400 }));
  for (let i = 0; i < 4; i++) s.push(snap({ maxWidth: 1200, width: 1200 }));
  assert.ok(containerScale(s).includes(1200), `1200 kept: ${containerScale(s)}`);
});

test('typography: footer fine print does not set the body size', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 60; i++) s.push(snap({ hasText: true, fontSize: 12, area: 4000, inFooter: true }));
  for (let i = 0; i < 12; i++) s.push(snap({ hasText: true, fontSize: 17, area: 3000, tag: 'p' }));
  assert.equal(extractTypography(s).body.size, 17);
});

test('typography: a real heading is the display type, not big text in a mock-up', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 20; i++) s.push(snap({ hasText: true, fontSize: 16, area: 3000, tag: 'p' }));
  for (let i = 0; i < 30; i++) s.push(snap({ hasText: true, fontSize: 32, area: 20000, fontFamily: 'SF Pro Text' }));
  s.push(snap({ hasText: true, fontSize: 64, area: 30000, fontWeight: 600, tag: 'h1' }));
  const t = extractTypography(s);
  assert.equal(t.display.size, 64);
  assert.equal(t.display.family, 'Inter');
  assert.ok(t.scale.includes(64), `64 in the scale: ${t.scale}`);
});

test('brand: the accent stands off the background, never equals it', () => {
  const s: StyleSnapshot[] = [];
  // A large chromatic canvas (like Discord's dark-indigo homepage) plus a
  // distinct brand accent on buttons (blurple).
  for (let i = 0; i < 20; i++) s.push(snap({ background: 'rgb(26, 32, 129)', area: 20000 }));
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(255, 255, 255)', hasText: true, area: 500, fontSize: 16 }));
  for (let i = 0; i < 8; i++) s.push(snap({ background: 'rgb(88, 101, 242)', interactive: true, area: 900, tag: 'button' }));
  const { colors } = extractColors(s);
  assert.equal(colors.background, '#1a2081', 'the indigo canvas is the background');
  assert.notEqual(colors.accent, colors.background, 'the accent is not the background');
  assert.equal(colors.accent, '#5865f2', 'the accent is the distinct button color');
});

test('brand: one giant chromatic section does not outweigh the color on every button', () => {
  const s: StyleSnapshot[] = [snap({ background: 'rgb(255, 255, 255)', area: 4_000_000 })];
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(20, 20, 20)', hasText: true, area: 500 }));
  // A single tan hero band a megapixel across, against a gold used on many small controls.
  s.push(snap({ background: 'rgb(197, 168, 146)', area: 1_000_000 }));
  for (let i = 0; i < 12; i++) s.push(snap({ color: 'rgb(169, 126, 43)', interactive: true, hasText: true, area: 1200, tag: 'a' }));
  const { colors } = extractColors(s);
  assert.equal(colors.accent, '#a97e2b', 'the color on the controls, not the one big band');
});

test('brand: link colors set for a dark band do not speak for a light page', () => {
  const s: StyleSnapshot[] = [snap({ background: 'rgb(255, 255, 255)', area: 4_000_000 })];
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(29, 29, 31)', hasText: true, area: 500 }));
  // Many light-blue footer links on a near-black footer, fewer blue links on white.
  for (let i = 0; i < 25; i++) s.push(snap({ color: 'rgb(41, 151, 255)', interactive: true, hasText: true, area: 1500, tag: 'a', backdrop: 'rgb(22, 22, 23)' }));
  for (let i = 0; i < 12; i++) s.push(snap({ color: 'rgb(0, 102, 204)', interactive: true, hasText: true, area: 1500, tag: 'a', backdrop: 'rgb(255, 255, 255)' }));
  assert.equal(extractColors(s).colors.accent, '#0066cc', 'the link color on the page itself');
});

test('brand: an illustration counts once, not once per shape', () => {
  const s: StyleSnapshot[] = [snap({ background: 'rgb(7, 8, 10)', area: 4_000_000 })];
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(240, 240, 240)', hasText: true, area: 500 }));
  // Forty blue shapes in one hero drawing, and a coral on links and a banner.
  for (let i = 0; i < 40; i++) s.push(snap({ tag: 'path', fill: 'rgb(20, 60, 163)', area: 6000, svgRoot: 0 }));
  for (let i = 0; i < 6; i++) s.push(snap({ color: 'rgb(255, 99, 99)', interactive: true, hasText: true, area: 900, tag: 'a' }));
  s.push(snap({ background: 'rgb(255, 99, 99)', area: 22000 }));
  const { colors } = extractColors(s);
  assert.equal(colors.accent, '#ff6363', 'the coral the page uses, not the drawing');
});

test('brand: a chromatic logo color the page uses is the accent', () => {
  const s: StyleSnapshot[] = [snap({ background: 'rgb(255, 255, 255)', area: 4_000_000 })];
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(20, 20, 20)', hasText: true, area: 500 }));
  for (let i = 0; i < 10; i++) s.push(snap({ background: 'rgb(37, 99, 235)', interactive: true, area: 2000, tag: 'button' }));
  s.push(snap({ color: 'rgb(255, 99, 99)', interactive: true, hasText: true, area: 900, tag: 'a' }));
  assert.equal(extractColors(s, [], ['rgb(255, 99, 99)']).colors.accent, '#2563eb', 'one stray use of the mark color is not enough');
  for (let i = 0; i < 2; i++) s.push(snap({ color: 'rgb(255, 99, 99)', interactive: true, hasText: true, area: 900, tag: 'a' }));
  assert.equal(extractColors(s).colors.accent, '#2563eb', 'without a logo, the most-used color');
  assert.equal(extractColors(s, [], ['rgb(255, 99, 99)']).colors.accent, '#ff6363', 'with a coral mark, its coral');
  assert.equal(extractColors(s, [], ['rgb(0, 0, 0)']).colors.accent, '#2563eb', 'a black mark says nothing');
});

test('brand: recovers a toggle-based dark mode that prefers-color-scheme misses', () => {
  // A light site that ignores prefers-color-scheme (light emulation == dark
  // emulation), but a manual theme toggle produced a dark palette (input.toggled).
  const darkToggled: StyleSnapshot[] = [];
  for (let i = 0; i < 20; i++) darkToggled.push(snap({ background: 'rgb(13, 17, 23)', area: 10000 }));
  for (let i = 0; i < 30; i++) darkToggled.push(snap({ color: 'rgb(240, 240, 240)', hasText: true, area: 500, fontSize: 16 }));
  for (let i = 0; i < 6; i++) darkToggled.push(snap({ background: 'rgb(88, 166, 255)', interactive: true, area: 900, tag: 'button' }));
  const brand = assembleBrand({ ...input(lightSite(), lightSite(), 'rgb(255, 255, 255)'), toggled: darkToggled });
  assert.deepEqual(Object.keys(brand.colors).sort(), ['dark', 'light'], 'both modes recovered via the toggle');
  assert.equal(brand.colors.light?.background, '#ffffff');
  assert.equal(brand.colors.dark?.background, '#0d1117');
});

test('typography: the heading scale collapses duplicate sizes and orders them largest-first', () => {
  const s: StyleSnapshot[] = [];
  // h1 and h2 both at 58px (common), plus a non-monotonic big h4 above a small h3.
  for (let i = 0; i < 4; i++) s.push(snap({ tag: 'h1', fontSize: 58, fontWeight: 700, area: 3000, hasText: true }));
  for (let i = 0; i < 4; i++) s.push(snap({ tag: 'h2', fontSize: 58, fontWeight: 600, area: 2000, hasText: true }));
  for (let i = 0; i < 4; i++) s.push(snap({ tag: 'h3', fontSize: 20, fontWeight: 600, area: 900, hasText: true }));
  for (let i = 0; i < 4; i++) s.push(snap({ tag: 'h4', fontSize: 40, fontWeight: 600, area: 1200, hasText: true }));
  for (let i = 0; i < 20; i++) s.push(snap({ fontSize: 16, hasText: true, area: 500 }));
  const sizes = Object.values(extractTypography(s).headings ?? {}).map((h) => h.size);
  assert.deepEqual(sizes, [58, 40, 20], 'the duplicate 58px collapses to one and sizes read largest-first');
});

test('typography: a stray uppercase mono badge does not make the whole mono role shout', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 12; i++) s.push(snap({ fontFamily: 'Inter', fontSize: 16, fontWeight: 400, area: 700, hasText: true }));
  // mono: the largest single cluster is uppercase labels, but most mono area is normal-case code.
  for (let i = 0; i < 6; i++) s.push(snap({ fontFamily: 'Roboto Mono', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', area: 500, hasText: true }));
  for (let i = 0; i < 5; i++) s.push(snap({ fontFamily: 'Roboto Mono', fontSize: 14, fontWeight: 400, area: 500, hasText: true }));
  for (let i = 0; i < 5; i++) s.push(snap({ fontFamily: 'Roboto Mono', fontSize: 13, fontWeight: 400, area: 500, hasText: true }));
  const mono = extractTypography(s).mono;
  assert.ok(mono, 'a mono role is detected');
  assert.equal(mono?.transform, undefined, 'minority uppercase does not set the mono transform');

  // But genuinely-dominant uppercase mono keeps it.
  const s2: StyleSnapshot[] = [];
  for (let i = 0; i < 12; i++) s2.push(snap({ fontFamily: 'Inter', fontSize: 16, area: 700, hasText: true }));
  for (let i = 0; i < 10; i++) s2.push(snap({ fontFamily: 'Roboto Mono', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', area: 500, hasText: true }));
  for (let i = 0; i < 2; i++) s2.push(snap({ fontFamily: 'Roboto Mono', fontSize: 14, fontWeight: 400, area: 500, hasText: true }));
  assert.equal(extractTypography(s2).mono?.transform, 'uppercase', 'dominant uppercase mono keeps the transform');
});

function snap(p: Partial<StyleSnapshot>): StyleSnapshot {
  return {
    tag: 'div', area: 100, width: 100, maxWidth: 0, color: 'rgb(20, 20, 20)', background: 'rgba(0, 0, 0, 0)',
    borderColor: 'rgb(0, 0, 0)', borderWidth: 0, fontFamily: 'Inter', fontSize: 16, fontWeight: 400,
    lineHeight: 24, letterSpacing: '0', textTransform: 'none', fontStyle: 'normal', fontStretch: 'normal', fontVariantNumeric: 'normal', fontFeatureSettings: 'normal', fontVariationSettings: 'normal', fontOpticalSizing: 'auto', wordSpacing: '0', radius: 0, shadow: '', paddingTop: 0, paddingLeft: 0,
    marginTop: 0, gap: 0, backgroundImage: '', fill: '', stroke: '', hasText: false, interactive: false, ...p,
  };
}

function input(light: StyleSnapshot[], dark: StyleSnapshot[], defaultBackground: string) {
  return { light, dark, mobile: [], defaultBackground, fontFaces: [], fontFiles: [], hoverAccents: [], extraGradients: [], measure: 0, signals: { elementCount: light.length, title: '', textLength: 5000 } };
}

function lightSite(): StyleSnapshot[] {
  const s: StyleSnapshot[] = [];
  // white canvas
  for (let i = 0; i < 20; i++) s.push(snap({ background: 'rgb(255, 255, 255)', area: 10000 }));
  // dark body text
  for (let i = 0; i < 30; i++) s.push(snap({ color: 'rgb(20, 20, 20)', hasText: true, area: 500, fontSize: 16, fontWeight: 400 }));
  // muted secondary text
  for (let i = 0; i < 10; i++) s.push(snap({ color: 'rgb(110, 110, 120)', hasText: true, area: 200, fontSize: 14 }));
  // headings
  for (let i = 0; i < 4; i++) s.push(snap({ color: 'rgb(20, 20, 20)', hasText: true, area: 3000, fontSize: 48, fontWeight: 700 }));
  // blue accent buttons
  for (let i = 0; i < 6; i++) s.push(snap({ background: 'rgb(37, 99, 235)', interactive: true, area: 900, radius: 8, tag: 'button' }));
  // spacing + radii + border
  for (let i = 0; i < 10; i++) s.push(snap({ paddingTop: 8, gap: 16, area: 400 }));
  for (let i = 0; i < 10; i++) s.push(snap({ paddingTop: 16, area: 400 }));
  for (let i = 0; i < 6; i++) s.push(snap({ paddingTop: 24, radius: 12, area: 400, borderWidth: 1, borderColor: 'rgb(229, 229, 229)' }));
  return s;
}

test('brand: recovers a light palette with roles', () => {
  const { mode, colors } = extractColors(lightSite());
  assert.equal(mode, 'light');
  assert.equal(colors.background, '#ffffff');
  assert.equal(colors.text1, '#141414');
  assert.equal(colors.accent, '#2563eb', 'blue button color is the accent');
  assert.notEqual(colors.text2, colors.text1, 'a secondary text color is distinguished');
});

test('brand: detects dark mode from a dark canvas', () => {
  const s: StyleSnapshot[] = [];
  for (let i = 0; i < 20; i++) s.push(snap({ background: 'rgb(15, 15, 20)', area: 10000 }));
  for (let i = 0; i < 20; i++) s.push(snap({ color: 'rgb(240, 240, 245)', hasText: true, area: 500 }));
  assert.equal(extractColors(s).mode, 'dark');
});

test('brand: recovers type roles and scales', () => {
  const brand = assembleBrand(input(lightSite(), lightSite(), 'rgb(255, 255, 255)'));
  assert.equal(brand.mode, 'light');
  assert.ok(brand.colors.light, 'light palette present');
  assert.equal(brand.typography.families[0], 'Inter');
  assert.equal(brand.typography.body.size, 16);
  assert.ok(brand.typography.display.size >= 40, 'display picks up the heading size');
  assert.equal(brand.typography.display.weight, 700);
  assert.ok(brand.typography.weights.includes(400) && brand.typography.weights.includes(700), `weights were ${brand.typography.weights}`);
  assert.ok(brand.spacing.includes(8) && brand.spacing.includes(16), `spacing was ${brand.spacing}`);
  assert.equal(brand.spacing[0], 0, 'spacing scale starts at 0');
  assert.ok(brand.radii.includes(8), `radii were ${brand.radii}`);
});

test('brand: emits both palettes when the site themes light and dark', () => {
  const light = lightSite();
  const dark: StyleSnapshot[] = [];
  for (let i = 0; i < 20; i++) dark.push(snap({ background: 'rgb(15, 15, 20)', area: 10000 }));
  for (let i = 0; i < 20; i++) dark.push(snap({ color: 'rgb(240, 240, 245)', hasText: true, area: 500 }));
  const brand = assembleBrand(input(light, dark, 'rgb(255, 255, 255)'));
  assert.equal(brand.mode, 'light', 'primary mode from default background');
  assert.ok(brand.colors.light && brand.colors.dark, 'both palettes emitted when themed');
  assert.equal(brand.colors.dark?.background, '#0f0f14');
});

test('brand: emits a single palette when the site ignores the scheme', () => {
  const only = lightSite();
  const brand = assembleBrand(input(only, only, 'rgb(255, 255, 255)'));
  assert.deepEqual(Object.keys(brand.colors), ['light']);
});

test('brand: a single palette is named for its own ground, not the un-forced background', () => {
  // The page paints html dark (an overscroll colour) and its content on white,
  // the same whichever scheme is forced: one light palette, not a "dark" one.
  const only = lightSite();
  const brand = assembleBrand(input(only, only, 'rgb(34, 56, 41)'));
  assert.equal(brand.mode, 'light');
  assert.deepEqual(Object.keys(brand.colors), ['light']);
  assert.equal(brand.colors.light?.background, '#ffffff');
});

test('color: mergePalette folds near-identical colors together', () => {
  const merged = mergePalette([
    { key: '#061b31', weight: 10 },
    { key: '#061b32', weight: 5 },
    { key: '#e5edf5', weight: 8 },
  ]);
  assert.equal(merged.length, 2, 'the two near-navies collapse into one');
  assert.equal(merged[0].key, '#061b31', 'heaviest member is the representative');
  assert.equal(merged[0].weight, 15);
});

test('brand: a bot/challenge page is flagged with near-zero confidence', () => {
  const brand = assembleBrand({
    light: [], dark: [], mobile: [], defaultBackground: 'rgb(255,255,255)', fontFaces: [], fontFiles: [], hoverAccents: [], extraGradients: [], measure: 0,
    signals: { elementCount: 12, title: 'Just a moment...', textLength: 40 },
  });
  assert.equal(brand.challenged, true);
  assert.ok(brand.confidence <= 0.1, `confidence was ${brand.confidence}`);
});

test('brand: infers a success state from a palette green, not the accent', () => {
  const site = lightSite();
  for (let i = 0; i < 5; i++) site.push(snap({ background: 'rgb(22, 163, 74)', interactive: true, area: 300, tag: 'button' }));
  const brand = assembleBrand(input(site, site, 'rgb(255, 255, 255)'));
  assert.ok(brand.accents.length >= 2, `accents ${brand.accents}`);
  assert.equal(brand.colors.light?.accent, '#2563eb', 'blue is still the primary accent');
  assert.ok(brand.states.success, `expected a success state, got ${JSON.stringify(brand.states)}`);
});

test('color: luminance ranks light above dark', () => {
  const white = parseColor('rgb(255,255,255)')!;
  const black = parseColor('rgb(0,0,0)')!;
  assert.ok(luminance(white) > luminance(black));
});
