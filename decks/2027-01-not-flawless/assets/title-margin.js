'use strict';

/**
 * The title slide's margin: a column of words that quietly edits itself.
 *
 * Each word is a real invisible substitution from our IAM runs (NF_DATA.margin):
 * the reference word, and what a vision-language model wrote instead, one or two
 * letters apart. While the title slide is showing, one word changes every few
 * seconds: the letters that differ lift off and the model's letters settle in,
 * crimson for a moment, then grey like the rest. When every word has changed,
 * they change back, one at a time, without the crimson (back to the page is no
 * departure). Only the letters that differ move; the rest of the word stays put
 * and makes room.
 *
 * Print, ?nomotion and reduced motion: a still column with a few words changed
 * and their new letters in crimson.
 */
(function () {
	const D = window.NF_DATA && window.NF_DATA.margin;
	const host = document.getElementById('title-margin');
	if (!D || !host) return;

	const still =
		/print-pdf/i.test(window.location.search) ||
		/nomotion/i.test(window.location.search) ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const STEP = 4600; // ms between changes
	const FIRST = 2600; // ms before the first change after the slide appears
	const FRESH = 2600; // ms the new letters stay crimson
	const STILL_CHANGED = [0, 3, 6, 9]; // words shown changed in the still state

	// split two words into shared prefix, the differing middles, shared suffix
	function split(a, b) {
		let p = 0;
		while (p < a.length && p < b.length && a[p] === b[p]) p++;
		let s = 0;
		while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
		return [a.slice(0, p), a.slice(p, a.length - s), b.slice(p, b.length - s), a.slice(a.length - s)];
	}

	const words = D.map((pair) => {
		const [pre, midA, midB, suf] = split(pair.page, pair.model);
		const el = document.createElement('span');
		el.className = 'tm__w';
		const mid = document.createElement('span');
		mid.className = 'tm__mid';
		// an empty middle (a letter added or dropped) gets a zero-width space, so it keeps a baseline
		const a = document.createElement('span');
		a.className = 'tm__a';
		a.textContent = midA || '​';
		const b = document.createElement('span');
		b.className = 'tm__b';
		b.textContent = midB || '​';
		mid.append(a, b);
		el.append(document.createTextNode(pre), mid, document.createTextNode(suf));
		host.appendChild(el);
		return { el, mid, a, b, model: false, timer: null };
	});

	// the middle's width follows whichever letters are showing, so the suffix makes room
	// offsetWidth is in layout pixels, whatever scale Reveal applies to the slides
	function fit(w) {
		w.mid.style.width = `${(w.model ? w.b : w.a).offsetWidth}px`;
	}
	function setModel(w, toModel, fresh) {
		w.model = toModel;
		w.el.classList.toggle('is-model', toModel);
		clearTimeout(w.timer);
		if (toModel && fresh) {
			w.el.classList.add('is-fresh');
			w.timer = setTimeout(() => w.el.classList.remove('is-fresh'), FRESH);
		} else {
			w.el.classList.remove('is-fresh');
		}
		fit(w);
	}

	function shuffled(n) {
		const order = [...Array(n).keys()];
		for (let i = n - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}
		return order;
	}

	let order = shuffled(words.length);
	let toModel = true;
	let running = null;

	function step() {
		const next = order.find((i) => words[i].model !== toModel);
		if (next === undefined) {
			toModel = !toModel; // every word has changed: turn back the other way
			order = shuffled(words.length);
			return step();
		}
		setModel(words[next], toModel, toModel);
	}
	function start() {
		if (running) return;
		running = setTimeout(function tick() {
			step();
			running = setTimeout(tick, STEP);
		}, FIRST);
	}
	function stop() {
		clearTimeout(running);
		running = null;
	}

	function init() {
		const ready = document.fonts ? document.fonts.ready : Promise.resolve();
		ready.then(() => {
			if (still) {
				words.forEach((w, i) => setModel(w, STILL_CHANGED.includes(i), false));
				STILL_CHANGED.forEach((i) => words[i] && words[i].el.classList.add('is-fresh'));
				return;
			}
			words.forEach(fit);
			const onTitle = () => {
				const s = Reveal.getCurrentSlide();
				return s && s.contains(host);
			};
			if (onTitle()) start();
			Reveal.on('slidechanged', () => (onTitle() ? start() : stop()));
			Reveal.on('resize', () => words.forEach(fit));
		});
	}

	if (/print-pdf/i.test(window.location.search)) {
		Reveal.on('pdf-ready', init);
	} else if (Reveal.isReady()) {
		init();
	} else {
		Reveal.on('ready', init);
	}
})();
