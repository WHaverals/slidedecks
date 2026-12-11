#!/usr/bin/env node
// Stamp a deck's own stylesheets and scripts with a fingerprint of their content, so a browser that
// cached yesterday's file cannot pair it with today's slides.
//
//   npm run stamp -- decks/2027-01-not-flawless
//
// Rewrites href="x.css" and src="assets/x.js" in the deck's index.html to href="x.css?v=1a2b3c4d"
// (the first 8 hex digits of the file's SHA-1). Only files inside the deck folder are stamped; the
// shared theme and node_modules are left alone. Run it after every change to a deck's CSS or JS;
// `npm run check` fails when a stamp is out of date.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function deckAssets(deckDir) {
	const html = fs.readFileSync(path.join(deckDir, 'index.html'), 'utf8');
	const re = /(<link\b[^>]*\bhref="|<script\b[^>]*\bsrc=")([^"?#]+)(\?v=[0-9a-f]*)?(")/g;
	const found = [];
	for (const m of html.matchAll(re)) {
		const ref = m[2];
		if (/^(https?:|\/\/|\/|\.\.\/|data:)/.test(ref) || !/\.(css|js|mjs)$/.test(ref)) continue;
		const file = path.join(deckDir, ref);
		if (!fs.existsSync(file)) continue;
		const want = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
		found.push({ ref, have: m[3] ? m[3].slice(3) : null, want });
	}
	return { html, re, found };
}

export function stamp(deckDir) {
	const { html, re } = deckAssets(deckDir);
	const out = html.replace(re, (all, pre, ref, _v, post) => {
		if (/^(https?:|\/\/|\/|\.\.\/|data:)/.test(ref) || !/\.(css|js|mjs)$/.test(ref)) return all;
		const file = path.join(deckDir, ref);
		if (!fs.existsSync(file)) return all;
		const v = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
		return `${pre}${ref}?v=${v}${post}`;
	});
	if (out !== html) fs.writeFileSync(path.join(deckDir, 'index.html'), out);
	return out !== html;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
	const deckArg = process.argv[2];
	if (!deckArg) {
		console.error('usage: npm run stamp -- decks/<deck>');
		process.exit(2);
	}
	const deckDir = path.resolve(root, deckArg);
	const changed = stamp(deckDir);
	for (const a of deckAssets(deckDir).found) console.log(`${a.ref}?v=${a.want}`);
	console.log(changed ? 'stamped index.html' : 'stamps already current');
}
