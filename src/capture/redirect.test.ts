/** A capture that lands somewhere else says so. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redirectedTo } from './session.js';

test('redirect: another host is reported, with its path', () => {
  assert.equal(redirectedTo('https://www.spotify.com', 'https://open.spotify.com/'), 'open.spotify.com');
  assert.equal(redirectedTo('https://example.com', 'https://example.com/en-us/home'), 'example.com/en-us/home');
});

test('redirect: a trailing slash, query or hash is not a redirect', () => {
  assert.equal(redirectedTo('https://stripe.com', 'https://stripe.com/'), null);
  assert.equal(redirectedTo('https://stripe.com/pricing/', 'https://stripe.com/pricing?x=1#top'), null);
});
