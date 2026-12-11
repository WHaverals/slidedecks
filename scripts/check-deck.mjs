#!/usr/bin/env node
// Check a deck for the house rules and the tells of machine-made slides, on the rendered slides.
//
//   npm run check -- decks/2027-01-not-flawless [--pdf exports/deck.pdf]
//
// Serves the repo itself, prints the deck with ?print-pdf in the installed Chrome (Playwright), and
// looks at every slide in its final state. FAIL is a house rule (see CLAUDE.md, "No AI signature"),
// CHECK needs a human look. A check is waived on the record with data-allow="key ..." on the element
// or an ancestor; waived findings are counted, not hidden. Quoted source text (blockquote, q, cite,
// a .refs list, or data-allow="quote") keeps its own words and punctuation: the copy checks skip it.
// Exit code 1 when anything FAILs.
//
// The visual tells extend the deck rules with lists from two open projects: Hallmark
// (github.com/nutlope/hallmark, MIT) and Unslop (github.com/heydamir/unslop, CC BY 4.0). Only the
// tells that make sense on a fixed 960 x 700 canvas are kept; their web-page checks are left out.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { deckAssets } from './stamp-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const deckArg = args.find((a) => !a.startsWith('--'));
if (!deckArg) {
	console.error('usage: npm run check -- decks/<deck> [--pdf out.pdf]');
	process.exit(2);
}
const deckDir = path.resolve(root, deckArg);
if (!fs.existsSync(path.join(deckDir, 'index.html'))) {
	console.error(`no index.html in ${deckDir}`);
	process.exit(2);
}
const pdfAt = args.indexOf('--pdf');
const pdfOut = pdfAt > -1 ? path.resolve(process.cwd(), args[pdfAt + 1]) : null;

// a static server over the repo root, so the check needs nothing else running
const TYPES = {
	'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
	'.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
	'.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
	'.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf', '.txt': 'text/plain',
	'.csv': 'text/csv', '.parquet': 'application/octet-stream',
};
const server = http.createServer((req, res) => {
	let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
	let file = path.join(root, p);
	if (!file.startsWith(root)) return res.writeHead(403).end();
	if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
	if (!fs.existsSync(file)) return res.writeHead(404).end();
	res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
	fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/${path.relative(root, deckDir).split(path.sep).join('/')}/`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('console', (m) => {
	if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) consoleErrors.push(m.text());
});
page.on('response', (r) => {
	if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) consoleErrors.push(`${r.status()} ${r.url().replace(/^https?:\/\/127\.0\.0\.1:\d+/, '')}`);
});
await page.goto(base + '?print-pdf', { waitUntil: 'networkidle' });
await page.waitForSelector('.pdf-page', { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(2500);

const report = await page.evaluate(() => {
	// ---------- helpers ----------
	const AVOID_FONTS = ['fraunces', 'inter', 'playfair display', 'playfair', 'instrument serif', 'cormorant', 'cormorant garamond', 'dm serif display', 'dm serif text', 'space grotesk', 'ibm plex sans', 'ibm plex serif', 'ibm plex mono'];
	const MONO = /mono|courier|consolas|menlo|monaco|source code|fira code/i;
	// quoted source text: a reference list, a quotation, or anything marked data-allow="quote"
	const QUOTED = '.refs, .references, cite, q, blockquote, [data-allow~="quote"]';
	const HYPE = /\b(supercharg\w*|seamless(ly)?|unlock\w*|revolutioni[sz]\w*|game-?chang\w*|cutting-edge|unleash\w*|empower\w*|elevat(e|es|ing) your|ai-powered|delve\w*)\b/i;
	const rgb = (s) => {
		const m = s && s.match(/rgba?\(([^)]+)\)/);
		if (!m) return null;
		const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
		return { r, g, b, a };
	};
	const hsl = (c) => {
		const r = c.r / 255, g = c.g / 255, b = c.b / 255;
		const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
		if (max === min) return { h: 0, s: 0, l };
		const d = max - min;
		const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
		return { h: h * 60, s, l };
	};
	const saturated = (c) => c && c.a > 0.15 && hsl(c).s > 0.3 && hsl(c).l > 0.08 && hsl(c).l < 0.95;
	const dist = (a, b) => (a && b ? Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) : 0);
	const firstFamily = (ff) => ff.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase();
	const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
	const label = (el) => {
		const cls = typeof el.className === 'string' ? el.className : el.getAttribute('class') || '';
		return el.tagName.toLowerCase() + (cls ? '.' + cls.trim().split(/\s+/).slice(0, 2).join('.') : '');
	};
	const allowed = (el, key) => {
		const a = el.closest('[data-allow]');
		return a ? a.getAttribute('data-allow').split(/\s+/).includes(key) : false;
	};
	const shadows = (v) => (v && v !== 'none' ? v.split(/,(?![^(]*\))/) : []);
	const blurOf = (sh) => {
		const nums = (sh.replace(/rgba?\([^)]*\)|#[0-9a-f]+|[a-z]+\([^)]*\)/gi, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
		return nums.length >= 3 ? nums[2] : 0;
	};
	const visible = (el) => (el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true);

	// ---------- per slide ----------
	const slides = [];
	[...document.querySelectorAll('.pdf-page')].forEach((pg, i) => {
		const sec = pg.querySelector('section');
		if (!sec) return;
		const sb = sec.getBoundingClientRect();
		const found = [];
		const add = (level, key, el, detail) => {
			if (el && allowed(el, key)) return found.push({ level: 'WAIVED', key, where: label(el), detail });
			found.push({ level, key, where: el ? label(el) : '', detail: detail || '' });
		};
		let lowest = 0;
		sec.querySelectorAll('*').forEach((el) => {
			if (el.closest('aside.notes, .slide-footer, .pdf-page-number, .slide-number')) return;
			if (!visible(el)) return;
			const cs = getComputedStyle(el);
			const text = ownText(el);
			const b = el.getBoundingClientRect();
			const isMedia = ['IMG', 'svg', 'CANVAS', 'VIDEO'].includes(el.tagName);
			if (b.width && b.height && (text || isMedia) && el.tagName !== 'H2' && el.tagName !== 'H1') lowest = Math.max(lowest, b.bottom - sb.top);

			// layout
			if (text && parseFloat(cs.fontSize) < 14.9) add('FAIL', 'small', el, cs.fontSize);
			if (b.width && b.height && (text || isMedia) && (b.right > sb.left + 962 || b.bottom > sb.top + 702 || b.left < sb.left - 2 || b.top < sb.top - 2)) add('FAIL', 'overflow', el);

			// type
			if (text && /[a-z]/i.test(text)) {
				if (cs.textTransform === 'uppercase' || (cs.fontVariantCaps && cs.fontVariantCaps !== 'normal')) add('FAIL', 'caps', el, `"${text.slice(0, 30)}"`);
				const ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
				if (ls > 0.03) add('FAIL', 'tracked', el, `${ls.toFixed(2)}em`);
				if (/\b[A-Z]{3,}\s+[A-Z]{3,}\b/.test(text) && !el.closest(QUOTED)) add('CHECK', 'allcaps', el, `"${text.slice(0, 30)}"`);
				const fam = firstFamily(cs.fontFamily);
				if (MONO.test(fam) && !el.closest('td, th, code, kbd, pre, table')) add('FAIL', 'mono', el, fam);
				if (AVOID_FONTS.includes(fam)) add('FAIL', 'font', el, fam);
			}

			// colour, surface, depth
			const bgi = cs.backgroundImage;
			if (bgi && bgi.includes('gradient(')) {
				const stops = (bgi.match(/rgba?\([^)]+\)/g) || []).map(rgb).filter(saturated);
				const hues = stops.map((c) => hsl(c).h);
				const spread = hues.length > 1 ? Math.max(...hues) - Math.min(...hues) : 0;
				const clip = cs.webkitBackgroundClip || cs.backgroundClip;
				if (clip === 'text') add('FAIL', 'gradient', el, 'gradient text');
				else if (spread > 30) add('FAIL', 'gradient', el, 'hue-to-hue gradient');
				else if (stops.length && bgi.includes('radial-gradient(')) add('CHECK', 'gradient', el, 'coloured radial wash');
			}
			if (shadows(cs.boxShadow).some((s) => !/inset/.test(s) && blurOf(s) > 2)) add('FAIL', 'shadow', el, 'drop shadow or glow');
			if (shadows(cs.textShadow).some((s) => blurOf(s) > 1)) add('FAIL', 'shadow', el, 'text glow');
			if (cs.filter && cs.filter.includes('drop-shadow')) add('FAIL', 'shadow', el, 'drop-shadow filter');
			const bl = parseFloat(cs.borderLeftWidth);
			if (bl >= 3 && saturated(rgb(cs.borderLeftColor)) && parseFloat(cs.borderRightWidth) === 0 && b.height >= 18) add('FAIL', 'stripe', el, `${bl}px coloured left rule`);

			// shapes
			const rad = parseFloat(cs.borderTopLeftRadius);
			const radPx = cs.borderTopLeftRadius.endsWith('%') ? (rad / 100) * b.height : rad;
			const hasBox = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0;
			if ((text || el.querySelector('*')) && hasBox && b.height >= 14 && b.height <= 48 && b.width >= 1.6 * b.height && radPx >= b.height / 2 - 1 && el.textContent.trim()) add('FAIL', 'pill', el, `"${el.textContent.trim().slice(0, 24)}"`);

			// copy; quoted text keeps the words and punctuation of its source
			if (text && !el.closest(QUOTED)) {
				if (/\p{Extended_Pictographic}/u.test(text.replace(/[©®™]/g, ''))) add('FAIL', 'emoji', el, `"${text.slice(0, 30)}"`);
				if (/!/.test(text) && !el.closest('code, pre')) add('CHECK', 'bang', el, `"${text.slice(0, 40)}"`);
				if (HYPE.test(text)) add('CHECK', 'hype', el, `"${text.match(HYPE)[0]}"`);
				if (/^0\d$/.test(text)) add('FAIL', 'zero-pad', el, text);
				if (/^[\d.,%×+−–-]{1,8}$/.test(text) && parseFloat(cs.fontSize) >= 40 && saturated(rgb(cs.color))) add('CHECK', 'stat', el, text);
			}
		});

		// a card inside a card
		const boxed = (el) => {
			const cs = getComputedStyle(el);
			const b = el.getBoundingClientRect();
			if (b.width < 120 || b.height < 60) return false;
			const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
			const edged = parseFloat(cs.borderTopWidth) >= 1 && parseFloat(cs.borderBottomWidth) >= 1 && parseFloat(cs.borderLeftWidth) >= 1;
			const ring = /inset/.test(cs.boxShadow) || edged;
			return filled && ring;
		};
		const cards = [...sec.querySelectorAll('div, section, article, figure, li, p, span')].filter((el) => !el.closest('aside.notes') && visible(el) && boxed(el));
		cards.forEach((c) => {
			const inner = cards.find((d) => d !== c && c.contains(d));
			if (inner) add('CHECK', 'nested-card', inner, `inside ${label(c)}`);
		});

		// titles: one position, one line, one voice
		let title = '';
		const h = sec.matches('.frame') ? sec.querySelector(':scope > h2') : sec.querySelector('h1, h2');
		if (h) {
			const hb = h.getBoundingClientRect();
			const hcs = getComputedStyle(h);
			title = h.textContent.replace(/\s+/g, ' ').trim();
			if (sec.matches('.frame')) {
				if (Math.abs(hb.top - sb.top - 26) > 3) add('FAIL', 'title', h, `top ${Math.round(hb.top - sb.top)}`);
				const lh = hcs.lineHeight === 'normal' ? parseFloat(hcs.fontSize) * 1.25 : parseFloat(hcs.lineHeight);
				if (hb.height > lh * 1.5) add('FAIL', 'title', h, 'wraps');
				if (h.scrollWidth > h.clientWidth + 2) add('FAIL', 'title', h, `runs ${h.scrollWidth - h.clientWidth}px past its line`);
				if (title.length > 40) add('CHECK', 'title-long', h, `${title.length} characters`);
				if (lowest && lowest < 0.55 * 700) add('CHECK', 'dead-bottom', null, `content ends at ${Math.round(lowest)} of 700`);
			}
			const hc = rgb(hcs.color);
			h.querySelectorAll('*').forEach((c) => {
				const t = c.textContent.trim();
				if (!t || t === title || !visible(c)) return;
				const ccs = getComputedStyle(c);
				const why = [];
				if (dist(rgb(ccs.color), hc) > 40) why.push('colour');
				if (ccs.fontStyle !== hcs.fontStyle) why.push('italic');
				if (Math.abs(parseFloat(ccs.fontWeight) - parseFloat(hcs.fontWeight)) >= 200) why.push('weight');
				if (ccs.backgroundColor !== 'rgba(0, 0, 0, 0)') why.push('highlight');
				if (why.length) add('FAIL', 'accent-word', c, `"${t.slice(0, 24)}" set apart by ${why.join(', ')}`);
			});
			['::before', '::after'].forEach((pseudo) => {
				const p = getComputedStyle(h, pseudo);
				if (p.content !== 'none' && p.content !== 'normal' && saturated(rgb(p.backgroundColor)) && parseFloat(p.height) <= 10) add('FAIL', 'accent-bar', h, pseudo);
			});
		}

		// prose tics in what the audience reads
		const copy = sec.cloneNode(true);
		copy.querySelectorAll('aside.notes').forEach((n) => n.remove());
		copy.querySelectorAll(QUOTED).forEach((n) => n.remove());
		const t = copy.textContent.replace(/\s+/g, ' ');
		if (/—/.test(t)) add('FAIL', 'dash', null, 'em dash');
		if (/→/.test(t)) add('FAIL', 'arrow', null, '→ joining words');
		if (/·/.test(t)) add('FAIL', 'middot', null, '· joining words');
		if (/\bquietly\b/i.test(t)) add('FAIL', 'quietly', null, 'quietly');
		if (/\bnot\b[^.]{0,40}\bbut\b/i.test(t)) add('CHECK', 'notbut', null, '"not X but Y"');

		// for the deck-wide checks
		const rows = [...sec.querySelectorAll('*')].filter((el) => !el.closest('table, aside.notes') && visible(el)).filter((el) => {
			const sibs = el.parentElement ? [...el.parentElement.children] : [];
			return sibs.length >= 3 && sibs.every((s) => parseFloat(getComputedStyle(s).borderTopWidth) >= 1);
		});
		slides.push({ n: i + 1, cls: sec.className, title, found, ruledList: rows.length > 0 });
	});

	// ---------- deck-wide ----------
	const deck = [];
	const ruled = slides.filter((s) => s.ruledList).length;
	if (ruled >= 3) deck.push({ level: 'CHECK', key: 'ruled-rows', detail: `hairline-ruled row lists on ${ruled} slides` });
	const sec = document.querySelector('.reveal .slides section');
	const paper = rgb(getComputedStyle(document.querySelector('.reveal') || document.body).backgroundColor) || rgb(getComputedStyle(document.body).backgroundColor);
	const h = document.querySelector('.reveal .slides h2, .reveal .slides h1');
	const accent = rgb(getComputedStyle(document.documentElement).getPropertyValue('--w-accent').trim() ? (() => {
		const probe = document.createElement('span');
		probe.style.color = 'var(--w-accent)';
		document.body.appendChild(probe);
		const c = getComputedStyle(probe).color;
		probe.remove();
		return c;
	})() : '');
	if (paper && h) {
		const p = hsl(paper);
		const serif = /serif/i.test(getComputedStyle(h).fontFamily) && !/sans/i.test(firstFamily(getComputedStyle(h).fontFamily));
		const warm = p.l > 0.9 && p.h >= 25 && p.h <= 70 && p.s > 0.15;
		const clay = accent && hsl(accent).h <= 40 && hsl(accent).s > 0.35;
		if (warm && clay) deck.push({ level: 'CHECK', key: 'named-look', detail: `warm cream paper, ${serif ? 'a serif display, ' : ''}and a terracotta-to-vermilion accent: the look now read as machine-made; move one axis (accent, paper or display)` });
	}
	return { slides, deck, sec: !!sec };
});

// stylesheets of the deck: every rule the source declares must reach the browser
const css = await page.evaluate(async (deckUrl) => {
	const out = [];
	for (const s of document.styleSheets) {
		if (!s.href || !s.href.startsWith(deckUrl)) continue;
		const src = await fetch(s.href, { cache: 'no-store' }).then((r) => r.text());
		let d = 0;
		let top = 0;
		for (const ch of src.replace(/\/\*[\s\S]*?\*\//g, '')) {
			if (ch === '{') {
				if (!d) top++;
				d++;
			} else if (ch === '}') d--;
		}
		out.push({ file: s.href.slice(deckUrl.length), parsed: s.cssRules.length, source: top });
	}
	return out;
}, base);

if (pdfOut) {
	fs.mkdirSync(path.dirname(pdfOut), { recursive: true });
	await page.pdf({ path: pdfOut, width: '960px', height: '700px', printBackground: true });
}
await browser.close();
server.close();

// ---------- report ----------
let fails = 0;
let checks = 0;
let waived = 0;
const failSlides = new Set();
for (const s of report.slides) {
	const shown = s.found.filter((f) => f.level !== 'WAIVED');
	waived += s.found.length - shown.length;
	if (!shown.length) continue;
	console.log(`\n${String(s.n).padStart(2)}  ${s.title || '[' + (s.cls.split(' ')[0] || 'slide') + ']'}`);
	const groups = new Map();
	for (const f of shown) {
		const k = `${f.level} ${f.key}`;
		if (!groups.has(k)) groups.set(k, []);
		groups.get(k).push(f);
	}
	for (const [k, fs_] of groups) {
		const [level, key] = k.split(' ');
		if (level === 'FAIL') {
			fails += fs_.length;
			failSlides.add(s.n);
		} else checks += fs_.length;
		const eg = fs_.slice(0, 2).map((f) => [f.where, f.detail].filter(Boolean).join(' ')).join('; ');
		console.log(`    ${level.padEnd(5)} ${key.padEnd(12)} ${fs_.length > 1 ? fs_.length + 'x  ' : ''}${eg}`);
	}
}
for (const d of report.deck) {
	checks++;
	console.log(`\ndeck  ${d.level.padEnd(5)} ${d.key.padEnd(12)} ${d.detail}`);
}
for (const c of css) {
	if (c.parsed !== c.source) {
		fails++;
		console.log(`\ncss   FAIL  ${c.file}: the browser kept ${c.parsed} of ${c.source} rules (a stray declaration dropped one)`);
	}
}
// a deck's own CSS and JS carry a fingerprint, so no browser pairs a cached old file with new slides
for (const a of deckAssets(deckDir).found) {
	if (!a.have) {
		checks++;
		console.log(`\nstamp CHECK ${a.ref} has no ?v= fingerprint: npm run stamp -- ${path.relative(root, deckDir)}`);
	} else if (a.have !== a.want) {
		fails++;
		console.log(`\nstamp FAIL  ${a.ref}?v=${a.have} is out of date (the file is now ${a.want}): npm run stamp -- ${path.relative(root, deckDir)}`);
	}
}
if (consoleErrors.length) {
	fails += consoleErrors.length;
	console.log(`\nconsole FAIL ${consoleErrors.length} error(s): ${consoleErrors.slice(0, 3).join(' | ')}`);
}
console.log(`\n${report.slides.length} pages: ${fails} FAIL on ${failSlides.size} slide(s), ${checks} CHECK, ${waived} waived on the record` + (css.length ? `; css ${css.map((c) => `${c.file} ${c.parsed}/${c.source}`).join(', ')}` : ''));
if (pdfOut) console.log('PDF:', path.relative(process.cwd(), pdfOut));
process.exit(fails ? 1 : 0);
