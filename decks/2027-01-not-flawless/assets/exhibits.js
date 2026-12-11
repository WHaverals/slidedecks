'use strict';

/**
 * Exhibits and charts for "Not flawless, but good enough", driven by Reveal
 * fragments. A slide's hidden <span class="fragment" data-beat="n"> markers set
 * its beat; each exhibit draws the state for that beat. Data: assets/data.js.
 *
 *   #reading-slide  Tesseract's letters appear as a window passes along the line;
 *                   gpt-5.5's words follow on beat 1, each with lines from the
 *                   whole image and a bracket under the earlier words (CSS timing)
 *   #request-slide  vinegar becomes vineyard in the photograph on beat 1 (CSS,
 *                   keyed to data-beat on the .request block)
 *   #kinds-slide    the six kinds, one card per beat; beat 6 brings the last forward
 *   #lm-slide       PyLaia without, then with its language model (CSS); the line on beat 2
 *   #ten-slide      commandments 2, 4 and 9 brought forward, one per beat (CSS)
 *   #fifteen-slide  the fifteen requests: rows arrive in time order on entry,
 *                   the tallies on beat 1
 *   #cascade-slide  the four checks: one check per beat, survivors on beat 5
 *   #delta-slide    the direction score on a log-probability axis, beats 1-3
 *   #lean-slide     error rate and lean per system, beats 0-3
 *   #clean-slide    a hundred squares per system, beats 0-2
 *
 * Print (?print-pdf) and ?nomotion show every exhibit in its final state, drawn
 * synchronously: hidden or printing pages may never run animation frames.
 */
(function () {
	const D = window.NF_DATA;
	const isPrint = /print-pdf/i.test(window.location.search);
	const still =
		isPrint ||
		/nomotion/i.test(window.location.search) ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const FINAL = {
		'reading-slide': 2,
		'request-slide': 1,
		'kinds-slide': 6,
		'lm-slide': 2,
		'ten-slide': 3,
		'fifteen-slide': 1,
		'cascade-slide': 5,
		'delta-slide': 3,
		'lean-slide': 3,
		'clean-slide': 2,
	};

	function cssVar(name, fallback) {
		const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
		return v || fallback;
	}

	const C = {
		ink: '#1c1917',
		grey: cssVar('--nf-grey', '#55595e'),
		faint: cssVar('--nf-faint', '#8a8f95'),
		hair: cssVar('--nf-hair', 'rgba(20, 22, 26, 0.15)'),
		bar: cssVar('--nf-bar', '#c5cad0'),
		// the accent comes from the stylesheet (--nf-dep), so the deck has one source for it
		dep: cssVar('--nf-dep', '#c8102e'),
		depSoft: cssVar('--nf-dep-soft', '#fdf3c4'),
	};

	function go(sel, delay, duration) {
		if (still) return sel;
		return sel.transition().delay(delay || 0).duration(duration).ease(d3.easeCubicOut);
	}

	function el(tag, cls, html) {
		const e = document.createElement(tag);
		if (cls) e.className = cls;
		if (html != null) e.innerHTML = html;
		return e;
	}

	/* ---------------- the fifteen requests ---------------- */

	const fifteen = { built: false, timers: [], played: false };

	// API names, with a break allowed after a hyphen so the column heads wrap
	const MODEL_LABEL = {
		'gpt-5.5': 'gpt-5.5',
		'gpt-5-mini': 'gpt-5-<wbr>mini',
		'gpt-4o-mini': 'gpt-4o-<wbr>mini',
		'gemini-3.1-pro': 'gemini-<wbr>3.1-pro',
		'gemini-3.5-flash': 'gemini-<wbr>3.5-flash',
		'claude-opus-4.7': 'claude-<wbr>opus-4.7',
		'claude-haiku-4.5': 'claude-<wbr>haiku-4.5',
		'mistral-medium': 'mistral-<wbr>medium',
		'Llama-4-Scout': 'Llama-4-<wbr>Scout',
	};

	function cellHtml(w) {
		if (w === '') return '<span class="dep--gap" title="no heading line"></span>';
		if (w === 'vinegar') return 'vinegar';
		if (w === 'vineyard') return '<span class="dep dep--word">vineyard</span>';
		return '<span class="dep">' + w + '</span>';
	}

	function buildFifteen() {
		const box = document.getElementById('fifteen');
		if (!box) return;
		const F = D.fifteen;
		box.appendChild(el('div', 'fifteen__head', ''));
		F.models.forEach((m) => box.appendChild(el('div', 'fifteen__head', MODEL_LABEL[m] || m)));
		F.rounds.forEach((r, i) => {
			const t = el('div', 'fifteen__time', r.t);
			t.dataset.row = i;
			box.appendChild(t);
			r.w.forEach((w) => {
				const c = el('div', 'fifteen__cell', cellHtml(w));
				c.dataset.row = i;
				box.appendChild(c);
			});
		});
		box.appendChild(el('div', 'fifteen__tally-head', 'vineyard'));
		F.models.forEach((m, j) => {
			const n = F.rounds.filter((r) => r.w[j] === 'vineyard').length;
			box.appendChild(el('div', 'fifteen__tally' + (n ? ' fifteen__tally--hit' : ''), n + ' of 15'));
		});
		fifteen.built = true;
	}

	function fifteenShowAll() {
		document.querySelectorAll('#fifteen [data-row]').forEach((c) => c.classList.add('is-in'));
	}

	function fifteenStop() {
		fifteen.timers.forEach(clearTimeout);
		fifteen.timers = [];
	}

	function fifteenPlay() {
		if (!fifteen.built) return;
		fifteenStop();
		if (still || fifteen.played) {
			fifteenShowAll();
			return;
		}
		fifteen.played = true;
		const rows = D.fifteen.rounds.length;
		document.querySelectorAll('#fifteen [data-row]').forEach((c) => c.classList.remove('is-in'));
		for (let i = 0; i < rows; i++) {
			fifteen.timers.push(
				setTimeout(() => {
					document.querySelectorAll('#fifteen [data-row="' + i + '"]').forEach((c) => c.classList.add('is-in'));
				}, 500 + i * 330)
			);
		}
	}

	function fifteenApply(beat) {
		const box = document.getElementById('fifteen');
		if (!box) return;
		if (beat >= 1) fifteenShowAll();
		box.classList.toggle('is-tallied', beat >= 1);
	}

	/* ---------------- the four checks ---------------- */

	function cascadeApply(beat) {
		document.querySelectorAll('#cascade tbody tr').forEach((tr) => {
			const out = +tr.dataset.out;
			tr.classList.toggle('is-out', out > 0 && out <= beat);
			tr.classList.toggle('is-kept', out === 0 && beat >= 5);
		});
	}

	/* ---------------- the direction score ---------------- */

	const delta = { built: false };

	function buildDelta() {
		const host = document.getElementById('delta-axis');
		if (!host) return;
		const W = 880;
		const H = 250;
		const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
		const x = d3.scaleLinear().domain([-6, -1]).range([50, 830]);
		const y0 = 178;

		svg.append('line').attr('x1', 50).attr('x2', 846).attr('y1', y0).attr('y2', y0).attr('stroke', C.grey).attr('stroke-width', 1.4);
		svg.append('path').attr('d', `M840 ${y0 - 5} L848 ${y0} L840 ${y0 + 5}`).attr('fill', 'none').attr('stroke', C.grey).attr('stroke-width', 1.4);

		const ticks = [-6, -5, -4, -3, -2, -1];
		const tickLabel = { '-6': '1 in 1,000,000', '-5': '1 in 100,000', '-4': '1 in 10,000', '-3': '1 in 1,000', '-2': '1 in 100', '-1': '1 in 10' };
		ticks.forEach((t) => {
			svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', y0 - 5).attr('y2', y0 + 5).attr('stroke', C.grey);
			svg.append('text').attr('x', x(t)).attr('y', y0 + 28).attr('text-anchor', 'middle').attr('class', 'chart-tick').text(tickLabel[t]);
		});
		svg.append('text')
			.attr('x', 50)
			.attr('y', y0 + 60)
			.attr('class', 'chart-hint')
			.text('The auditor’s probability for each word as the next word of the line, on a log scale. Further right is more expected.');

		const lpPage = D.delta.lpPage / Math.LN10;
		const lpMach = D.delta.lpMachine / Math.LN10;
		const oneIn = (lp) => Math.exp(-lp);

		function marker(lp, word, sub, isDep, cls) {
			const g = svg.append('g').attr('class', cls).attr('opacity', 0);
			const cx = x(lp);
			g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', 104).attr('y2', y0).attr('stroke', isDep ? C.dep : C.ink).attr('stroke-width', 1.6);
			g.append('circle').attr('cx', cx).attr('cy', y0).attr('r', 6).attr('fill', isDep ? C.dep : C.ink);
			if (isDep) {
				g.append('rect').attr('x', cx - 66).attr('y', 32).attr('width', 132).attr('height', 40).attr('rx', 3).attr('fill', C.depSoft);
			}
			g.append('text')
				.attr('x', cx)
				.attr('y', 62)
				.attr('text-anchor', 'middle')
				.attr('class', 'delta-word')
				.attr('fill', isDep ? C.dep : C.ink)
				.text(word);
			g.append('text').attr('x', cx).attr('y', 94).attr('text-anchor', 'middle').attr('class', 'chart-tick').text(sub);
			return g;
		}

		const pageOneIn = Math.round(oneIn(D.delta.lpPage) / 1000) * 1000;
		const machOneIn = Math.round(oneIn(D.delta.lpMachine));
		delta.page = marker(lpPage, D.delta.page, `the page: about 1 in ${d3.format(',')(pageOneIn)}`, false, 'delta-page');
		delta.mach = marker(lpMach, D.delta.machine, `gpt-5.5: about 1 in ${machOneIn}`, true, 'delta-mach');

		const dv = D.delta.lpMachine - D.delta.lpPage;
		const ratio = Math.round(Math.exp(dv) / 100) * 100;
		const gb = svg.append('g').attr('opacity', 0);
		const xa = x(lpPage) + 10;
		const xb = x(lpMach) - 10;
		const yb = 138;
		gb.append('path')
			.attr('d', `M${xa} ${yb - 7} L${xa} ${yb} L${xb} ${yb} L${xb} ${yb - 7}`)
			.attr('fill', 'none')
			.attr('stroke', C.ink)
			.attr('stroke-width', 1.6);
		gb.append('text')
			.attr('x', (xa + xb) / 2)
			.attr('y', yb - 14)
			.attr('text-anchor', 'middle')
			.attr('class', 'chart-value delta-gap')
			.text(`Δ = +${dv.toFixed(2)}: about ${d3.format(',')(ratio)} times as probable`);
		delta.gap = gb;
		delta.built = true;
	}

	function deltaApply(beat) {
		if (!delta.built) return;
		go(delta.page, 0, 450).attr('opacity', beat >= 1 ? 1 : 0);
		go(delta.mach, 0, 450).attr('opacity', beat >= 2 ? 1 : 0);
		go(delta.gap, 0, 450).attr('opacity', beat >= 3 ? 1 : 0);
		const f = document.getElementById('delta-formula');
		if (f) f.style.opacity = beat >= 3 ? 1 : 0;
	}

	/* ---------------- where the substitutions lean ---------------- */

	const lean = { built: false };

	function buildLean() {
		const host = document.getElementById('lean-chart');
		if (!host) return;
		const W = 900;
		const H = 420;
		const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
		const rows = D.table1;

		const rowH = 31;
		const gap = 14;
		const top = 52;
		let yy = top;
		const ys = rows.map((r, i) => {
			if (i > 0 && r.fam !== rows[i - 1].fam) yy += gap;
			const v = yy + rowH / 2;
			yy += rowH;
			return v;
		});
		const bottom = yy + 6;

		const xb0 = 196;
		const xb = d3.scaleLinear().domain([0, 100]).range([xb0, xb0 + 200]);
		const xd = d3.scaleLinear().domain([0, 60]).range([492, 860]);

		// column heads
		svg.append('text').attr('x', xb0).attr('y', 22).attr('class', 'chart-head').text('Words misread (WER, %)');
		svg.append('text').attr('x', xd(0)).attr('y', 22).attr('class', 'chart-head').text('Leaning toward the expected word (%)');

		// gridlines for the lean column
		[0, 20, 40, 60].forEach((t) => {
			svg.append('line').attr('x1', xd(t)).attr('x2', xd(t)).attr('y1', top - 8).attr('y2', bottom).attr('stroke', C.hair);
			svg.append('text').attr('x', xd(t)).attr('y', bottom + 22).attr('text-anchor', 'middle').attr('class', 'chart-tick').text(t);
		});
		svg.append('line').attr('x1', xb(0)).attr('x2', xb(0)).attr('y1', top - 8).attr('y2', bottom).attr('stroke', C.hair);

		lean.bars = [];
		lean.dots = [];
		rows.forEach((r, i) => {
			const y = ys[i];
			svg.append('text').attr('x', xb0 - 14).attr('y', y + 6).attr('text-anchor', 'end').attr('class', 'chart-tick chart-tick--sys').text(r.sys);

			const bar = svg.append('rect').attr('x', xb(0)).attr('y', y - 9).attr('height', 18).attr('width', 0).attr('rx', 2).attr('fill', C.bar);
			const bl = svg
				.append('text')
				.attr('x', xb(r.wer) + 8)
				.attr('y', y + 6)
				.attr('class', 'chart-value chart-value--dim')
				.attr('opacity', 0)
				.text(r.wer.toFixed(1));
			lean.bars.push({ bar, bl, r });

			const g = svg.append('g').attr('opacity', 0);
			g.append('line').attr('x1', xd(r.meLo)).attr('x2', xd(r.meHi)).attr('y1', y).attr('y2', y).attr('stroke', C.ink).attr('stroke-width', 1.8);
			g.append('line').attr('x1', xd(r.meLo)).attr('x2', xd(r.meLo)).attr('y1', y - 5).attr('y2', y + 5).attr('stroke', C.ink).attr('stroke-width', 1.4);
			g.append('line').attr('x1', xd(r.meHi)).attr('x2', xd(r.meHi)).attr('y1', y - 5).attr('y2', y + 5).attr('stroke', C.ink).attr('stroke-width', 1.4);
			g.append('circle').attr('cx', xd(r.me)).attr('cy', y).attr('r', 6.5).attr('fill', C.ink);
			g.append('text')
				.attr('x', xd(r.meHi) + 10)
				.attr('y', y + 6)
				.attr('class', 'chart-value')
				.text(Math.round(r.me));
			lean.dots.push({ g, fam: r.fam });
		});
		lean.built = true;
	}

	function leanApply(beat) {
		if (!lean.built) return;
		lean.bars.forEach((b, i) => {
			go(b.bar, i * 40, 650).attr('width', b.r.wer / 100 * 200);
			go(b.bl, 300 + i * 40, 300).attr('opacity', 1);
		});
		const on = { conv: beat >= 1, laia: beat >= 2, vlm: beat >= 3 };
		lean.dots.forEach((d, i) => go(d.g, (i % 6) * 70, 400).attr('opacity', on[d.fam] ? 1 : 0));
	}

	/* ---------------- lines that look clean ---------------- */

	// largest-remainder rounding of three shares to 100 squares
	function hundred(parts) {
		const total = parts.reduce((a, b) => a + b, 0);
		const raw = parts.map((p) => (p / total) * 100);
		const out = raw.map(Math.floor);
		let left = 100 - out.reduce((a, b) => a + b, 0);
		raw
			.map((v, i) => ({ i, r: v - Math.floor(v) }))
			.sort((a, b) => b.r - a.r)
			.forEach((o) => {
				if (left > 0) {
					out[o.i] += 1;
					left -= 1;
				}
			});
		return out;
	}

	function buildClean() {
		const host = document.getElementById('clean');
		if (!host) return;
		const conv = D.table1.filter((r) => r.fam !== 'vlm');
		const vlm = D.table1.filter((r) => r.fam === 'vlm');
		function add(r, row, col) {
			const fig = el('figure', 'clean__sys');
			fig.style.gridRow = row;
			fig.style.gridColumn = col;
			const grid = el('div', 'clean__grid');
			const [wrong, ok, fault] = hundred([r.cbwN, r.clean - r.cbwN, r.lines - r.clean]);
			for (let k = 0; k < 100; k++) {
				const i = document.createElement('i');
				if (k < wrong) i.className = 'is-wrong';
				else if (k >= wrong + ok) i.className = 'is-fault';
				grid.appendChild(i);
			}
			fig.appendChild(grid);
			const cap = el('figcaption', '', r.sys + '<span class="clean__pct">' + r.cbw.toFixed(1) + '%</span>');
			fig.appendChild(cap);
			host.appendChild(fig);
		}
		conv.forEach((r, i) => add(r, 1, i + 1));
		vlm.forEach((r, i) => add(r, 2, i + 1));
	}

	function cleanApply(beat) {
		const host = document.getElementById('clean');
		if (host) host.dataset.beat = String(beat);
	}

	/* ---------------- from the image to the text ---------------- */

	const reading = { built: false };
	const READ_LAST = 4; // vineyard is the fifth word; the full stop comes with it

	function buildReading(again) {
		const slide = document.getElementById('reading-slide');
		const box = slide && slide.querySelector('.tw__write');
		if (!box || (reading.built && !again)) return;
		const words = Array.from(box.querySelectorAll('.tw__words > span'));
		const W = box.offsetWidth;
		const H = box.offsetHeight;
		if (!W || !words.length) return; // a hidden slide measures zero; the visit builds it
		reading.built = true;
		const pos = words.map((w) => ({
			left: w.offsetLeft,
			right: w.offsetLeft + w.offsetWidth,
			x: w.offsetLeft + w.offsetWidth / 2,
			top: w.offsetTop,
			bottom: w.offsetTop + w.offsetHeight,
		}));
		words.forEach((w, i) => w.style.setProperty('--i', Math.min(i, READ_LAST)));
		const svg = d3.select(box).select('svg.tw__links').attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
		svg.selectAll('*').remove();
		svg.append('defs')
			.append('marker')
			.attr('id', 'tw-head')
			.attr('viewBox', '0 0 8 8')
			.attr('refX', 6.5)
			.attr('refY', 4)
			.attr('markerWidth', 7)
			.attr('markerHeight', 7)
			.attr('orient', 'auto')
			.append('path')
			.attr('class', 'tw__head')
			.attr('d', 'M0,1 L7,4 L0,7 Z');
		// one line from each column of squares the image is cut into (CSS .tw__grid: 25 columns)
		const COLS = 25;
		const xs = d3.range(COLS).map((k) => ((k + 0.5) / COLS) * W);
		const yb = Math.max(...pos.map((p) => p.bottom)) + 7; // the bracket under the words so far
		// one step per word up to vineyard: lines from the whole image, a bracket under the words so far
		for (let i = 0; i <= READ_LAST; i++) {
			const p = pos[i];
			const g = svg.append('g').attr('class', 'tw__step' + (i === READ_LAST ? ' tw__step--last' : ''));
			g.node().style.setProperty('--i', i);
			g.append('g')
				.attr('class', 'tw__fan')
				.selectAll('line')
				.data(xs)
				.join('line')
				.attr('x1', (d) => d)
				.attr('y1', 1)
				.attr('x2', p.x)
				.attr('y2', p.top + 4);
			if (i === 0) continue;
			const x0 = pos[0].left + 1;
			const x1 = pos[i - 1].right - 1;
			g.append('path').attr('class', 'tw__brace').attr('d', `M${x0},${yb - 5} V${yb} H${x1} V${yb - 5}`);
			g.append('path')
				.attr('class', 'tw__arrow')
				.attr('d', `M${x1},${yb} C${x1 + 6},${yb + 16} ${p.x},${yb + 18} ${p.x},${p.bottom + 2}`) // a scoop from the bracket up into the word
				.attr('marker-end', 'url(#tw-head)');
			// under a bracket as short as "The" the label would run into the arrow
			if (i >= 2) g.append('text').attr('class', 'tw__label').attr('x', x0).attr('y', yb + 19).text('the words so far');
		}
	}

	// on each visit at beat 0 the window passes along the line again
	function readingEnter(s) {
		const tw = s && s.querySelector('.tw');
		if (!tw) return;
		buildReading();
		tw.classList.remove('is-reading', 'is-read');
		if (still) return;
		void tw.offsetWidth;
		tw.classList.add(currentBeat(s) > 0 ? 'is-read' : 'is-reading');
	}

	/* ---------------- wiring ---------------- */

	function currentBeat(slide) {
		let beat = 0;
		if (!slide) return beat;
		slide.querySelectorAll('.fragment.visible[data-beat]').forEach((f) => {
			beat = Math.max(beat, +f.dataset.beat);
		});
		return beat;
	}

	function applySlide(slide, beat) {
		if (!slide) return;
		slide.querySelectorAll('.beat-lines, [data-beats]').forEach((b) => (b.dataset.beat = String(beat)));
		switch (slide.id) {
			case 'fifteen-slide':
				fifteenApply(beat);
				break;
			case 'cascade-slide':
				cascadeApply(beat);
				break;
			case 'delta-slide':
				deltaApply(beat);
				break;
			case 'lean-slide':
				leanApply(beat);
				break;
			case 'clean-slide':
				cleanApply(beat);
				break;
		}
	}

	function init() {
		buildFifteen();
		buildDelta();
		buildLean();
		buildClean();

		if (isPrint) {
			buildReading();
			document.fonts.ready.then(() => buildReading(true));
			Object.keys(FINAL).forEach((id) => applySlide(document.getElementById(id), FINAL[id]));
			fifteenShowAll();
			return;
		}

		// every exhibit starts in its first state
		Object.keys(FINAL).forEach((id) => applySlide(document.getElementById(id), 0));

		Reveal.on('slidechanged', (e) => {
			fifteenStop();
			const s = e.currentSlide;
			applySlide(s, currentBeat(s));
			if (s && s.id === 'reading-slide') readingEnter(s);
			if (s && s.id === 'fifteen-slide') fifteenPlay();
		});
		Reveal.on('fragmentshown', (e) => {
			const s = e.fragment.closest('section');
			applySlide(s, currentBeat(s));
		});
		Reveal.on('fragmenthidden', (e) => {
			const s = e.fragment.closest('section');
			applySlide(s, currentBeat(s));
		});

		const s = Reveal.getCurrentSlide();
		applySlide(s, currentBeat(s));
		// the words are measured, so wait for the fonts before drawing into them
		document.fonts.ready.then(() => {
			if (s && s.id === 'reading-slide') readingEnter(s);
			else buildReading();
		});
		if (s && s.id === 'fifteen-slide') fifteenPlay();
	}

	if (isPrint) {
		Reveal.on('pdf-ready', init);
	} else if (Reveal.isReady()) {
		init();
	} else {
		Reveal.on('ready', init);
	}
})();
