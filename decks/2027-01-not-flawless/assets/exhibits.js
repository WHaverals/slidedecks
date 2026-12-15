'use strict';

/**
 * Exhibits and charts for "Not flawless, but good enough", driven by Reveal
 * fragments. A slide's hidden <span class="fragment" data-beat="n"> markers set
 * its beat; each exhibit draws the state for that beat. Data: assets/data.js.
 *
 *   #reading-slide  beat 1: two passes over the line, then a letter or nothing per
 *                   slice, merged into the recognizer's letters; beat 2: the squares
 *                   (13 x 2), a vector each, carried into the model's row after the instruction;
 *                   beat 3: the model's pieces, one at a time, each with a bracket
 *                   under the whole row so far (CSS timing)
 *   #request-slide  vinegar becomes vineyard in the photograph on beat 1 (CSS,
 *                   keyed to data-beat on the .request block)
 *   #kinds-slide    the six kinds, one card per beat; beat 6 brings the last forward
 *   #lm-slide       PyLaia without, then with its language model (CSS): words misread on
 *                   beat 1, invisible substitutions on beat 2, the line on beat 3
 *   #ten-slide      commandments 2, 4 and 9 one at a time, each with its stage label,
 *                   then all ten in ink on beat 4 (CSS)
 *   #fifteen-slide  the fifteen requests: rows arrive in time order on entry,
 *                   the tallies on beat 1
 *   #cascade-slide  the four checks as a track down the left: each beat draws one route,
 *                   fills its row and the junctions passed; beat 5 the invisible one
 *   #direction-slide  the direction score in general: rows on beat 1, the gap on beat 2,
 *                   the other sign on beat 3 (CSS, keyed to data-beat on .dir)
 *   #delta-slide    vinegar and vineyard: the probabilities and both marks on beat 1,
 *                   the gap and the filled-in formula on beat 2
 *   #lean-slide     mirrored bars: words misread to the left, drawn with the slide; the
 *                   right side (its head, zero and half lines) on beat 1, and the share
 *                   leaning toward the expected word in ink, one group per beat 1-3
 *   #clean-slide    a row of a hundred squares per system: the four systems before the
 *                   VLMs on entry (the VLM rows wait faint and unsplit), the six VLMs on
 *                   beat 1, the carmine squares and the shares on beat 2 (CSS)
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
		'reading-slide': 3,
		'request-slide': 1,
		'kinds-slide': 6,
		'lm-slide': 3,
		'ten-slide': 4,
		'fifteen-slide': 1,
		'cascade-slide': 5,
		'direction-slide': 3,
		'delta-slide': 2,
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

	// product names on screen (the API names are in the notes); they break at spaces
	const MODEL_LABEL = {
		'gpt-5.5': 'GPT-5.5',
		'gpt-5-mini': 'GPT-5 mini',
		'gpt-4o-mini': 'GPT-4o mini',
		'gemini-3.1-pro': 'Gemini 3.1 Pro',
		'gemini-3.5-flash': 'Gemini 3.5 Flash',
		'claude-opus-4.7': 'Claude Opus 4.7',
		'claude-haiku-4.5': 'Claude Haiku 4.5',
		'mistral-medium': 'Mistral Medium',
		'Llama-4-Scout': 'Llama 4 Scout',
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
			const t = el('div', 'fifteen__time', ''); // rows run in time order; the times are in the notes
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
		const box = document.getElementById('cascade');
		if (!box) return;
		// a bin keeps its pair once reached; a route shows only on its own beat
		box.querySelectorAll('[data-k]').forEach((el) => {
			const k = +el.dataset.k;
			const route = el.classList.contains('cascade__route');
			el.classList.toggle('is-on', route ? k === beat : k <= beat);
		});
		// a junction fills once a later route has gone past it
		box.querySelectorAll('[data-pass]').forEach((el) => el.classList.toggle('is-passed', beat > +el.dataset.pass));
	}

	/* ---------------- the direction score ---------------- */

	const delta = { built: false };

	function buildDelta() {
		const host = document.getElementById('delta-axis');
		if (!host) return;
		const W = 880;
		const H = 222;
		const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
		const x = d3.scaleLinear().domain([-6, -1]).range([60, 820]);
		const y0 = 172;

		svg.append('line').attr('x1', 60).attr('x2', 840).attr('y1', y0).attr('y2', y0).attr('stroke', C.grey).attr('stroke-width', 1.4);
		svg.append('path').attr('d', `M832 ${y0 - 5} L840 ${y0} L832 ${y0 + 5}`).attr('fill', 'none').attr('stroke', C.grey).attr('stroke-width', 1.4);

		const ticks = [-6, -5, -4, -3, -2, -1];
		const tickLabel = { '-6': '1 in 1,000,000', '-5': '1 in 100,000', '-4': '1 in 10,000', '-3': '1 in 1,000', '-2': '1 in 100', '-1': '1 in 10' };
		ticks.forEach((t) => {
			svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', y0 - 5).attr('y2', y0 + 5).attr('stroke', C.grey);
			svg.append('text').attr('x', x(t)).attr('y', y0 + 30).attr('text-anchor', 'middle').attr('class', 'chart-tick').text(tickLabel[t]);
		});

		// the scorer's logs are natural logs; the axis is marked in powers of ten
		const lpPage = D.delta.lpPage / Math.LN10;
		const lpMach = D.delta.lpMachine / Math.LN10;
		const oneIn = (lp) => Math.exp(-lp);
		const yWord = 48;

		function marker(lp, word, isDep, cls) {
			const g = svg.append('g').attr('class', cls).attr('opacity', 0);
			const cx = x(lp);
			g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', 66).attr('y2', y0).attr('stroke', isDep ? C.dep : C.ink).attr('stroke-width', 1.6);
			g.append('circle').attr('cx', cx).attr('cy', y0).attr('r', 6).attr('fill', isDep ? C.dep : C.ink);
			// the highlight is refitted to the word once the fonts are in
			const hl = isDep ? g.append('rect').attr('class', 'delta-hl').attr('x', cx - 63).attr('y', 16).attr('width', 126).attr('height', 44) : null;
			const t = g.append('text').attr('x', cx).attr('y', yWord).attr('text-anchor', 'middle').attr('class', 'delta-word').attr('fill', isDep ? C.dep : C.ink).text(word);
			if (hl) {
				document.fonts.ready.then(() => {
					const b = t.node().getBBox();
					if (b.width) hl.attr('x', b.x - 10).attr('y', b.y - 2).attr('width', b.width + 20).attr('height', b.height + 4);
				});
			}
			return g;
		}

		delta.page = marker(lpPage, D.delta.page, false, 'delta-page');
		delta.mach = marker(lpMach, D.delta.machine, true, 'delta-mach');

		// the rows and the formula take their numbers from the data too
		const fmt = d3.format(',');
		const dv = D.delta.lpMachine - D.delta.lpPage;
		const ratio = Math.round(Math.exp(dv) / 100) * 100;
		const put = (id, text) => {
			const e = document.getElementById(id);
			if (e) e.textContent = text;
		};
		put('delta-p-page', `about 1 in ${fmt(Math.round(oneIn(D.delta.lpPage) / 1000) * 1000)}`);
		put('delta-p-machine', `about 1 in ${Math.round(oneIn(D.delta.lpMachine))}`);
		put('delta-value', `+${dv.toFixed(2)}`);

		const gb = svg.append('g').attr('opacity', 0);
		const xa = x(lpPage) + 12;
		const xb = x(lpMach) - 12;
		const yb = 134;
		gb.append('path')
			.attr('d', `M${xa} ${yb - 7} L${xa} ${yb} L${xb} ${yb} L${xb} ${yb - 7}`)
			.attr('fill', 'none')
			.attr('stroke', C.ink)
			.attr('stroke-width', 1.6);
		gb.append('text')
			.attr('x', (xa + xb) / 2)
			.attr('y', yb - 13)
			.attr('text-anchor', 'middle')
			.attr('class', 'chart-value delta-gap')
			.text(`Δ = +${dv.toFixed(2)}: about ${fmt(ratio)} times as probable`);
		delta.gap = gb;
		delta.built = true;
	}

	// the rows' probabilities and the formula follow data-beat on .delta (CSS)
	function deltaApply(beat) {
		if (!delta.built) return;
		go(delta.page, 0, 450).attr('opacity', beat >= 1 ? 1 : 0);
		go(delta.mach, 0, 450).attr('opacity', beat >= 1 ? 1 : 0);
		go(delta.gap, 0, 450).attr('opacity', beat >= 2 ? 1 : 0);
	}

	/* ---------------- where the substitutions lean ----------------
	   Mirrored bars, names in the middle, both sides from 0 to 100. Words misread grow to
	   the left in the recessive bar grey and are drawn with the slide. The right side (its
	   head, the zero line and a line at half) arrives on beat 1, and the share of invisible
	   substitutions that lean toward the expected word grows to the right in ink, one group
	   per beat. No tick scales and no intervals: the 95% intervals are in the notes. */

	const lean = { built: false };

	function buildLean() {
		const host = document.getElementById('lean-chart');
		if (!host || lean.built) return;
		const rows = D.table1;
		const W = 960;
		const rowH = 38;
		const gap = 20;
		const top = 84;
		const bh = 20;
		let yy = top;
		const ys = rows.map((r, i) => {
			if (i > 0 && r.fam !== rows[i - 1].fam) yy += gap;
			const v = yy + rowH / 2;
			yy += rowH;
			return v;
		});
		const bottom = yy;
		const H = bottom + 34;
		const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);

		// the right-hand 100 would end at x 870, clear of Reveal's arrows on a 4:3 screen
		const L0 = 390; // zero of the left side
		const R0 = 570; // zero of the right side
		const xw = d3.scaleLinear().domain([0, 100]).range([L0, L0 - 300]);
		const xl = d3.scaleLinear().domain([0, 100]).range([R0, R0 + 300]);

		const text = (g, x, y, cls, s, anchor) =>
			g.append('text').attr('x', x).attr('y', y).attr('class', cls).attr('text-anchor', anchor || 'start').text(s);
		const vline = (g, x) => g.append('line').attr('x1', x).attr('x2', x).attr('y1', top - 6).attr('y2', bottom + 4).attr('stroke', C.hair);

		// both heads on two lines at the same height, in regular weight
		text(svg, L0, 32, 'lean__head', 'Words misread', 'end');
		text(svg, L0, 58, 'lean__head', '(WER, %)', 'end');
		vline(svg, L0);
		text(svg, L0, bottom + 28, 'chart-tick', '0', 'middle');

		const right = svg.append('g').attr('opacity', 0);
		text(right, R0, 32, 'lean__head', 'Invisible substitutions that lean');
		text(right, R0, 58, 'lean__head', 'toward the expected word (%)');
		vline(right, R0);
		vline(right, xl(50));
		text(right, R0, bottom + 28, 'chart-tick', '0', 'middle');
		text(right, xl(50), bottom + 28, 'chart-tick', 'half', 'middle');
		lean.right = right;

		const k = { conv: 0, laia: 0, vlm: 0 };
		lean.rows = rows.map((r, i) => {
			const y = ys[i];
			// the model behind Kraken is named on the slides before; the short name matches slides 18 and 22
			text(svg, (L0 + R0) / 2, y + 7, 'lean__sys', r.sys.replace(/ \(McCATMuS\)$/, ''), 'middle');
			svg.append('rect').attr('x', xw(r.wer)).attr('y', y - bh / 2).attr('height', bh).attr('width', L0 - xw(r.wer)).attr('fill', C.bar);
			text(svg, xw(r.wer) - 8, y + 6, 'chart-value chart-value--dim', r.wer.toFixed(1), 'end');
			const bar = svg.append('rect').attr('x', R0).attr('y', y - bh / 2).attr('height', bh).attr('width', 0).attr('fill', C.ink);
			const val = text(svg, xl(r.me) + 9, y + 7, 'lean__val', Math.round(r.me)).attr('opacity', 0);
			return { fam: r.fam, k: k[r.fam]++, w: xl(r.me) - R0, bar, val };
		});
		lean.built = true;
	}

	function leanApply(beat) {
		if (!lean.built) return;
		go(lean.right, 0, 400).attr('opacity', beat >= 1 ? 1 : 0);
		const on = { conv: beat >= 1, laia: beat >= 2, vlm: beat >= 3 };
		lean.rows.forEach((d) => {
			const shown = on[d.fam];
			go(d.bar, d.k * 70, 650).attr('width', shown ? d.w : 0);
			go(d.val, shown ? 450 + d.k * 70 : 0, 300).attr('opacity', shown ? 1 : 0);
		});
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

	// one row per system: a hundred squares, two deep and filled column by column, so the
	// carmine squares (looks clean, holds an invisible substitution) start at the left edge
	// in every row and line up like bars; then the outlined (looks clean), then the grey
	// (a visible fault). The share sits between the name and the squares, next to its
	// carmine run. DOM only, nothing measured, so it is built at once, print included.
	function buildClean() {
		const host = document.getElementById('clean-rows');
		if (!host || host.childElementCount) return;
		const rows = D.table1;
		rows.forEach((r, i) => {
			const vlm = r.fam === 'vlm';
			const first = vlm && i > 0 && rows[i - 1].fam !== 'vlm';
			const row = el('div', 'clean__row' + (vlm ? ' is-vlm' : '') + (first ? ' clean__row--gap' : ''));
			// the model behind Kraken is named on the slides before; the short name keeps the column narrow
			row.appendChild(el('span', 'clean__name', r.sys.replace(/ \(McCATMuS\)$/, '')));
			row.appendChild(el('span', 'clean__val', r.cbw.toFixed(1) + '%'));
			const grid = el('div', 'clean__grid');
			const [wrong, ok] = hundred([r.cbwN, r.clean - r.cbwN, r.lines - r.clean]);
			for (let k = 0; k < 100; k++) {
				const sq = document.createElement('i');
				if (k < wrong) sq.className = 'is-wrong';
				else if (k >= wrong + ok) sq.className = 'is-fault';
				sq.style.setProperty('--c', k >> 1);
				grid.appendChild(sq);
			}
			row.appendChild(grid);
			host.appendChild(row);
		});
		// the axis counts lines in a hundred; a tick sits in the gap after every tenth column
		// (12 px squares and a 2 px gap: 14 px a column)
		const axis = el('div', 'clean__axis');
		const ticks = el('div', 'clean__ticks');
		[0, 20, 40, 60, 80, 100].forEach((t) => {
			const s = el('span', '', String(t));
			s.style.left = (t === 0 ? 0 : (t / 2) * 14 - (t === 100 ? 2 : 1)) + 'px';
			ticks.appendChild(s);
		});
		axis.appendChild(ticks);
		axis.appendChild(el('div', 'clean__axtitle', 'Of every 100 lines a system returned'));
		host.appendChild(axis);
	}

	function cleanApply(beat) {
		const host = document.getElementById('clean');
		if (host) host.dataset.beat = String(beat);
	}

	/* ---------------- from the image to the text ---------------- */

	const reading = { built: false };
	const READ_LAST = 6; // the seventh piece, yard; the full stop comes with it
	const SLICES = 64; // the recognizer's slices across the line (a schematic: real ones are narrower)
	const COLS = 13; // the model's squares: 13 columns and 2 rows (CSS .tw .tw__grid), a vector each
	const CTC_H = 78; // height of the drawing under the recognizer's letters

	// a fixed grey for cell j of vector k, so every build draws the same vectors
	function vecShade(k, j) {
		const greys = ['#d2d6da', '#a3a8ae', '#6f747a', '#c5cad0', '#8a8f95'];
		return greys[(k * 7 + j * 3 + ((k * j) % 5)) % greys.length];
	}

	function buildReading(again) {
		const slide = document.getElementById('reading-slide');
		const box = slide && slide.querySelector('.tw__write');
		if (!box || (reading.built && !again)) return;
		const W = box.offsetWidth;
		if (!W) return; // a hidden slide measures zero; the visit builds it
		reading.built = true;
		drawSlices(slide, slide.querySelector('.tw__gloss').offsetWidth); // over the photograph, right of the names
		drawModel(slide, box, W);
	}

	// the recognizer: under its letters, a letter or nothing for each slice (two slices for a wide
	// letter, merged), two passes over the whole line, one each way, and the slices themselves
	function drawSlices(slide, W) {
		const svg = d3.select(slide).select('svg.tw__ctc').attr('width', W).attr('height', CTC_H).attr('viewBox', `0 0 ${W} ${CTC_H}`);
		svg.selectAll('*').remove();
		const w = W / SLICES;
		const yText = 33;
		const outs = new Array(SLICES).fill(null);
		const merges = [];
		slide.querySelectorAll('.tw__gloss span').forEach((el) => {
			const x = (parseFloat(el.style.getPropertyValue('--x')) / 100) * W;
			const k = Math.min(SLICES - 1, Math.floor(x / w));
			const ks = el.hasAttribute('data-rep') ? [k, k + 1] : [k];
			ks.forEach((kk) => {
				outs[kk] = { ch: el.textContent, dep: el.classList.contains('dep') };
				merges.push({ from: (kk + 0.5) * w, to: x });
			});
		});
		svg.append('g')
			.attr('class', 'tw__merges')
			.selectAll('path')
			.data(merges)
			.join('path')
			.attr('class', 'tw__merge')
			.attr('d', (m) => `M${m.to},2 L${m.from},${yText - 15}`);
		const g = svg.append('g').attr('class', 'tw__outs');
		outs.forEach((o, k) => {
			const cx = (k + 0.5) * w;
			if (o) g.append('text').attr('class', o.dep ? 'dep' : null).attr('x', cx).attr('y', yText).text(o.ch);
			else g.append('line').attr('class', 'tw__blank').attr('x1', cx - 2.5).attr('x2', cx + 2.5).attr('y1', yText - 5).attr('y2', yText - 5);
		});
		// the passes: forwards, then backwards, each the length of the line
		const passes = [
			{ y: 50, x0: 6, x1: W - 6, d: 0.3 },
			{ y: 60, x0: W - 6, x1: 6, d: 1.5 },
		];
		passes.forEach((q) => {
			const len = Math.abs(q.x1 - q.x0);
			const dir = Math.sign(q.x1 - q.x0);
			svg.append('path')
				.attr('class', 'tw__pass')
				.attr('d', `M${q.x0},${q.y} H${q.x1}`)
				.style('--len', len)
				.style('--d', `${q.d}s`);
			svg.append('path')
				.attr('class', 'tw__pass-head')
				.attr('d', `M${q.x1 + dir},${q.y} L${q.x1 - dir * 7},${q.y - 3.5} L${q.x1 - dir * 7},${q.y + 3.5} Z`)
				.style('--d', `${q.d + 1.05}s`);
		});
		svg.append('g')
			.selectAll('line')
			.data(d3.range(SLICES + 1))
			.join('line')
			.attr('class', 'tw__slice')
			.attr('x1', (k) => k * w)
			.attr('x2', (k) => k * w)
			.attr('y1', CTC_H - 7)
			.attr('y2', CTC_H);
	}

	// the model: each square a vector, the vectors carried into the row the language model reads
	// (after our instruction), and for each piece it writes, a bracket under the whole row so far
	function drawModel(slide, box, W) {
		const H = box.offsetHeight;
		const row = box.querySelector('.tw__row');
		const rel = (el) => {
			const left = row.offsetLeft + el.offsetLeft;
			const top = row.offsetTop + el.offsetTop;
			return { left, right: left + el.offsetWidth, x: left + el.offsetWidth / 2, top, bottom: top + el.offsetHeight };
		};
		const svg = d3.select(box).select('svg.tw__links').attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
		svg.selectAll('*').remove();
		svg.append('defs')
			.append('marker')
			.attr('id', 'tw-head')
			.attr('viewBox', '0 0 8 8')
			.attr('refX', 6.5)
			.attr('refY', 4)
			.attr('markerWidth', 6)
			.attr('markerHeight', 6)
			.attr('orient', 'auto')
			.append('path')
			.attr('class', 'tw__head-mark')
			.attr('d', 'M0,1 L7,4 L0,7 Z');
		// the columns of squares, from where the photograph sits in the drawing (right of the names)
		const bR = box.getBoundingClientRect();
		const sc = bR.width / box.offsetWidth || 1;
		const iR = slide.querySelector('.tw__page img').getBoundingClientRect();
		const X0 = (iR.left - bR.left) / sc;
		const PW = iR.width / sc;
		const xs = d3.range(COLS).map((k) => X0 + ((k + 0.5) / COLS) * PW);
		const yV = 16; // top of the vectors
		const CELL = 7;
		const CELLS = 5;
		const VW = 13; // a vector's width
		const yV1 = yV + CELL * CELLS;
		// a vector for each square: two under each column, the upper square's on the left
		const vx = xs.flatMap((x) => [x - VW / 2 - 2, x + VW / 2 + 2]);
		const imgs = Array.from(row.querySelectorAll('.tok--img'));
		imgs.forEach((t, n) => t.querySelectorAll('i').forEach((c, j) => (c.style.background = vecShade(n * 4 + 3, j))));
		const run = { left: rel(imgs[0]).left, right: rel(imgs[imgs.length - 1]).right, top: rel(imgs[0]).top };
		// the projector's lines first, under the vectors they leave from
		const yP = yV1 + 2;
		const yT = run.top - 1;
		svg.append('path')
			.attr('class', 'tw__funnel')
			.attr('d', `M${vx[0] - VW / 2},${yP} L${vx[vx.length - 1] + VW / 2},${yP} L${run.right},${yT} L${run.left},${yT} Z`);
		svg.append('g')
			.attr('class', 'tw__proj')
			.selectAll('path')
			.data(vx)
			.join('path')
			.attr('d', (x, k) => {
				const xt = run.left + 3 + (k / (vx.length - 1)) * (run.right - run.left - 6);
				const ym = (yP + yT) / 2;
				return `M${x},${yP} C${x},${ym} ${xt},${ym} ${xt},${yT}`;
			});
		const vecs = svg.append('g').attr('class', 'tw__vecs');
		// from each column of squares, a line that forks to its two vectors
		xs.forEach((x, k) =>
			vecs.append('path').attr('class', 'tw__drop').attr('fill', 'none').attr('d', `M${x},1 V${yV - 6} M${vx[2 * k]},${yV} V${yV - 6} H${vx[2 * k + 1]} V${yV}`)
		);
		vx.forEach((x, k) => {
			for (let j = 0; j < CELLS; j++) {
				vecs.append('rect')
					.attr('x', x - VW / 2)
					.attr('y', yV + j * CELL)
					.attr('width', VW)
					.attr('height', CELL)
					.attr('fill', vecShade(k, j));
			}
			vecs.append('rect')
				.attr('class', 'tw__vec-frame')
				.attr('x', x - VW / 2 - 0.5)
				.attr('y', yV - 0.5)
				.attr('width', VW + 1)
				.attr('height', CELL * CELLS + 1);
		});
		// the writing: one step per piece, a bracket under everything so far that turns up into it
		const pieces = Array.from(row.querySelectorAll('.tok--out'));
		pieces.forEach((t) => t.style.setProperty('--i', t.dataset.step));
		const first = rel(row.querySelector('.tok'));
		const yb = Math.max(...pieces.map((t) => rel(t).bottom)) + 14;
		const r = 8;
		for (let i = 0; i <= READ_LAST; i++) {
			const p = rel(pieces.find((t) => +t.dataset.step === i));
			const g = svg.append('g').attr('class', 'tw__step' + (i === READ_LAST ? ' tw__step--last' : ''));
			g.node().style.setProperty('--i', i);
			g.append('path')
				.attr('class', 'tw__brace')
				.attr('d', `M${first.left + 1},${yb - 5} V${yb} H${p.x - r} Q${p.x},${yb} ${p.x},${yb - r} V${p.bottom + 2}`)
				.attr('marker-end', 'url(#tw-head)');
		}
	}

	/* the two backups under slide 6: each reading step by step, in the main figure's language */

	const backups = { rec: false, vlm: false };
	const BW = 620; // the drawing column of a backup

	// the recognizer: the line at 36 px, cut into 3 px slices (76 over this strip); a vector per
	// slice; LSTM chains forwards and backwards; a letter or nothing per slice; the merged letters
	function buildRecBackup(again) {
		const slide = document.getElementById('reading-rec-slide');
		if (!slide || (backups.rec && !again)) return;
		backups.rec = true;
		const N = 76;
		const w = BW / N;
		const cx = (k) => (k + 0.5) * w;
		const ph = slide.querySelector('.twb__photo');
		const cuts = d3.select(ph).select('svg.twb__cuts').attr('viewBox', `0 0 ${BW} 97.5`).attr('preserveAspectRatio', 'none');
		cuts.selectAll('*').remove();
		cuts.selectAll('line')
			.data(d3.range(1, N))
			.join('line')
			.attr('class', 'twb__cut')
			.attr('x1', (k) => k * w)
			.attr('x2', (k) => k * w)
			.attr('y1', 0)
			.attr('y2', 97.5);
		const H = 46 + 8 + 69 + 8 + 46 + 8 + 66;
		const svg = d3.select(slide).select('svg.twb__art').attr('viewBox', `0 0 ${BW} ${H}`);
		svg.selectAll('*').remove();
		// a vector for each slice
		const vy = 10;
		for (let k = 0; k < N; k++) {
			for (let j = 0; j < 5; j++) {
				svg.append('rect').attr('x', cx(k) - 2.5).attr('y', vy + j * 5).attr('width', 5).attr('height', 5).attr('fill', vecShade(k, j));
			}
			svg.append('rect').attr('class', 'tw__vec-frame').attr('x', cx(k) - 3).attr('y', vy - 0.5).attr('width', 6).attr('height', 26);
		}
		// LSTM chains: one state per slice, forwards above, backwards below
		[
			{ y: 76, dir: 1 },
			{ y: 101, dir: -1 },
		].forEach((c) => {
			const x0 = c.dir > 0 ? cx(0) : cx(N - 1);
			const x1 = c.dir > 0 ? cx(N - 1) + 9 : cx(0) - 9;
			svg.append('path').attr('class', 'twb__pass').attr('d', `M${x0},${c.y} H${x1}`);
			svg.append('path')
				.attr('class', 'twb__pass-head')
				.attr('d', `M${x1 + c.dir},${c.y} L${x1 - c.dir * 7},${c.y - 3.5} L${x1 - c.dir * 7},${c.y + 3.5} Z`);
			svg.append('g')
				.selectAll('circle')
				.data(d3.range(N))
				.join('circle')
				.attr('class', 'twb__cell')
				.attr('cx', cx)
				.attr('cy', c.y)
				.attr('r', 2)
				.style('fill', '#f1f3f4');
		});
		// a letter or nothing for each slice, then the merge into letters at their places
		const letters = Array.from(document.querySelectorAll('#reading-slide .tw__gloss span')).map((el) => ({
			ch: el.textContent,
			x: (parseFloat(el.style.getPropertyValue('--x')) / 100) * BW,
			dep: el.classList.contains('dep'),
			rep: el.hasAttribute('data-rep'),
		}));
		const outs = new Array(N).fill(null);
		const merges = [];
		letters.forEach((l) => {
			const k = Math.min(N - 1, Math.floor(l.x / w));
			(l.rep ? [k, k + 1] : [k]).forEach((kk) => {
				outs[kk] = l;
				merges.push({ from: cx(kk), to: l.x });
			});
		});
		const yOut = 160;
		const g = svg.append('g').attr('class', 'twb__outs');
		outs.forEach((o, k) => {
			if (o) g.append('text').attr('class', o.dep ? 'dep' : null).attr('x', cx(k)).attr('y', yOut).text(o.ch);
			else g.append('line').attr('class', 'tw__blank').attr('x1', cx(k) - 2).attr('x2', cx(k) + 2).attr('y1', yOut - 5).attr('y2', yOut - 5);
		});
		svg.append('g')
			.selectAll('path')
			.data(merges)
			.join('path')
			.attr('class', 'tw__merge')
			.attr('d', (m) => `M${m.from},${yOut + 6} L${m.to},${yOut + 40}`);
		svg.append('g')
			.attr('class', 'twb__letters')
			.selectAll('text')
			.data(letters)
			.join('text')
			.attr('class', (l) => (l.dep ? 'dep' : null))
			.attr('x', (l) => l.x)
			.attr('y', yOut + 72)
			.text((l) => l.ch);
	}

	// the model: squares; a vector each, made with all squares in view; the projector into the row
	// after our instruction; and what gpt-5.5 wrote next, in fifteen requests with this image
	function buildVlmBackup(again) {
		const slide = document.getElementById('reading-vlm-slide');
		const flow = slide && slide.querySelector('.twb__flow');
		if (!flow || (backups.vlm && !again)) return;
		const H = flow.offsetHeight;
		if (!H) return; // hidden: the visit builds it
		backups.vlm = true;
		const row = flow.querySelector('.twb__row');
		row.style.top = `${78 + 92 - 31}px`;
		const rel = (el) => {
			const left = el.offsetLeft + (el.offsetParent === row ? row.offsetLeft : 0);
			const top = el.offsetTop + (el.offsetParent === row ? row.offsetTop : 0);
			return { left, right: left + el.offsetWidth, top, bottom: top + el.offsetHeight, mid: top + el.offsetHeight / 2 };
		};
		const imgs = Array.from(row.querySelectorAll('.tok--img'));
		imgs.forEach((t, n) => t.querySelectorAll('i').forEach((c, j) => (c.style.background = vecShade(n * 4 + 3, j))));
		const the = rel(row.querySelector('.twb__last .tok'));
		const svg = d3.select(flow).select('svg.twb__art').attr('viewBox', `0 0 ${BW} ${H}`);
		svg.selectAll('*').remove();
		svg.append('defs')
			.append('marker')
			.attr('id', 'twb-head')
			.attr('viewBox', '0 0 8 8')
			.attr('refX', 6.5)
			.attr('refY', 4)
			.attr('markerWidth', 6)
			.attr('markerHeight', 6)
			.attr('orient', 'auto')
			.append('path')
			.attr('class', 'tw__head-mark')
			.attr('d', 'M0,1 L7,4 L0,7 Z');
		const COLS_B = 13; // as on slide 6: 13 x 2 squares (CSS .tw__grid)
		const xs = d3.range(COLS_B).map((k) => ((k + 0.5) / COLS_B) * BW);
		// a vector for each square: two under each column, the upper square's on the left
		const vx = xs.flatMap((x) => [x - 6, x + 6]);
		const vy = 20;
		// the encoder: every vector made in one pass over all the squares
		svg.append('rect').attr('class', 'twb__band').attr('x', 0).attr('y', vy - 9).attr('width', BW).attr('height', 43);
		// from each column of squares, a line into the encoder that forks to its two vectors
		xs.forEach((x, k) =>
			svg.append('path').attr('class', 'tw__drop').attr('fill', 'none').attr('d', `M${x},-8 V${vy - 15} M${vx[2 * k]},${vy - 9} V${vy - 15} H${vx[2 * k + 1]} V${vy - 9}`)
		);
		vx.forEach((x, k) => {
			for (let j = 0; j < 5; j++) {
				svg.append('rect').attr('x', x - 4).attr('y', vy + j * 5).attr('width', 8).attr('height', 5).attr('fill', vecShade(k, j));
			}
			svg.append('rect').attr('class', 'tw__vec-frame').attr('x', x - 4.5).attr('y', vy - 0.5).attr('width', 9).attr('height', 26);
		});
		// the projector: into the image pieces of the row
		const run = { left: rel(imgs[0]).left, right: rel(imgs[imgs.length - 1]).right, top: rel(imgs[0]).top };
		const yP = vy + 34 + 2;
		const yT = run.top - 1;
		svg.append('path')
			.attr('class', 'tw__funnel')
			.attr('d', `M0,${yP} L${BW},${yP} L${run.right},${yT} L${run.left},${yT} Z`);
		svg.append('g')
			.attr('class', 'tw__proj')
			.selectAll('path')
			.data(vx)
			.join('path')
			.attr('d', (x, k) => {
				const xt = run.left + 2 + (k / (vx.length - 1)) * (run.right - run.left - 4);
				const ym = (yP + yT) / 2;
				return `M${x},${yP} C${x},${ym} ${xt},${ym} ${xt},${yT}`;
			});
		// what came next: each continuation starts where the row stops, with its count before it
		const alts = Array.from(flow.querySelectorAll('.twb__alt'));
		const tops = [178 + 14, 178 + 14 + 27 + 16];
		alts.forEach((a, n) => {
			a.style.top = `${tops[n]}px`;
			const first = a.querySelector('.tok');
			a.style.left = `${the.right + 10 - first.offsetLeft}px`; // the count sits left of the drop, the pieces right of it
			const y = tops[n] + first.offsetHeight / 2;
			const xs0 = the.right - 5;
			svg.append('path')
				.attr('class', 'tw__brace')
				.attr('d', `M${xs0},${the.bottom + 1} V${y - 6} Q${xs0},${y} ${xs0 + 6},${y} H${a.offsetLeft + first.offsetLeft - 3}`)
				.attr('marker-end', 'url(#twb-head)');
		});
	}

	// entering the slide past beat 0 shows the end states at once; back at beat 0 they play again
	function readingEnter(s) {
		const tw = s && s.querySelector('.tw');
		if (!tw) return;
		buildReading();
		tw.classList.toggle('is-read', currentBeat(s) > 0);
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
			case 'reading-slide':
				if (beat === 0) slide.querySelector('.tw').classList.remove('is-read');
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
			buildRecBackup();
			document.fonts.ready.then(() => {
				buildReading(true);
				buildRecBackup(true);
				buildVlmBackup(true);
			});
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
			if (s && s.id === 'reading-rec-slide') buildRecBackup();
			if (s && s.id === 'reading-vlm-slide') buildVlmBackup();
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
			buildRecBackup();
			if (s && s.id === 'reading-vlm-slide') buildVlmBackup();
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
