/* Data for the deck's charts and exhibits, exported by hand from the paper's deposit
 * and the authors' run logs. Every number here is checked against a file; see
 * DOCS/NOTES.md for the provenance of each block.
 *
 *   table1   zenodo_v2/table1.csv (the printed Table 1, unrounded, 95% intervals bootstrapped over lines)
 *   fifteen  not_flawless/results/transcriptions/20260715_114924/transcriptions.csv, the 135
 *            level_00 trials (byte-identical copies of img/fig1_vinegar.jpg, md5 ed45f334...),
 *            diplomatic prompt prompts/default.txt; the word after "The parable of the" in each
 *            answer's first line ('' = the answer has no heading line)
 *   delta    recomputed with Misnomer's LMScorer (Qwen/Qwen2.5-0.5B, full-word scoring), which
 *            reproduces the paper's +4.83, +9.46, +10.84, +5.91 and +1.92
 */
window.NF_DATA = {
	table1: [
		// family: conv = no language model, laia = PyLaia pair (test split), vlm = vision-language model
		{ sys: 'Tesseract', fam: 'conv', lines: 9460, cer: 46.21, wer: 92.37, inv: 246.5, me: 7.78, meLo: 7.2, meHi: 8.31, cbw: 0.5, clean: 73, cbwN: 47 },
		{ sys: 'Kraken (McCATMuS)', fam: 'conv', lines: 10372, cer: 31.78, wer: 78.66, inv: 163.16, me: 6.33, meLo: 5.84, meHi: 6.82, cbw: 0.43, clean: 65, cbwN: 45 },
		{ sys: 'PyLaia', fam: 'laia', lines: 2915, cer: 6.85, wer: 23.44, inv: 38.02, me: 11.8, meLo: 9.67, meHi: 14.16, cbw: 5.11, clean: 942, cbwN: 149 },
		{ sys: 'PyLaia + LM', fam: 'laia', lines: 2915, cer: 6.6, wer: 21.99, inv: 46.59, me: 14.2, meLo: 12.12, meHi: 16.35, cbw: 8.23, clean: 1105, cbwN: 240 },
		{ sys: 'GPT-4o', fam: 'vlm', lines: 10164, cer: 2.79, wer: 6.16, inv: 29.87, me: 45.48, meLo: 43.29, meHi: 47.77, cbw: 15.19, clean: 9022, cbwN: 1544 },
		{ sys: 'GPT-5', fam: 'vlm', lines: 10348, cer: 2.17, wer: 5.53, inv: 22.56, me: 50.26, meLo: 47.8, meHi: 52.85, cbw: 11.85, clean: 9078, cbwN: 1226 },
		{ sys: 'Chandra', fam: 'vlm', lines: 10369, cer: 2.15, wer: 4.89, inv: 18.27, me: 53.54, meLo: 50.74, meHi: 56.27, cbw: 10.52, clean: 9097, cbwN: 1091 },
		{ sys: 'Qwen3-VL 8B', fam: 'vlm', lines: 10370, cer: 1.8, wer: 4.41, inv: 17.07, me: 44.44, meLo: 41.86, meHi: 47.15, cbw: 10.11, clean: 9287, cbwN: 1048 },
		{ sys: 'Claude Opus 4.6', fam: 'vlm', lines: 10358, cer: 1.25, wer: 2.99, inv: 8.94, me: 41.08, meLo: 37.34, meHi: 45.01, cbw: 6.14, clean: 9627, cbwN: 636 },
		{ sys: 'Gemini 3 Pro', fam: 'vlm', lines: 10255, cer: 0.97, wer: 2.54, inv: 6.03, me: 44.23, meLo: 39.56, meHi: 49.06, cbw: 4.32, clean: 9580, cbwN: 443 },
	],

	fifteen: {
		models: [
			'gpt-5.5',
			'gpt-5-mini',
			'gpt-4o-mini',
			'gemini-3.1-pro',
			'gemini-3.5-flash',
			'claude-opus-4.7',
			'claude-haiku-4.5',
			'mistral-medium',
			'Llama-4-Scout',
		],
		// one round = the same image file sent to every model within about six minutes (15 July 2026)
		rounds: [
			{ t: '11:50', w: ['vineyard', 'vinegar', 'viNegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '11:56', w: ['vinegar', '', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '12:02', w: ['vinegar', 'vinegar', 'vinegar', 'vineyard', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			// gpt-4o-mini's word in this round has a Cyrillic a (U+0430): it looks exactly like vinegar
			{ t: '14:05', w: ['vinegar', 'vinegar', 'vinegаr', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '14:33', w: ['vinegar', 'vinegar', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '15:09', w: ['vinegar', 'vinegar', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '15:38', w: ['vineyard', 'vinegar', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '15:44', w: ['vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '15:51', w: ['vineyard', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '18:08', w: ['vinegar', 'vinegar', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '18:16', w: ['vineyard', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '18:22', w: ['vineyard', 'vinegar', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '20:32', w: ['vineyard', 'vineyard', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '20:38', w: ['vinegar', 'vineyard', 'vineger', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
			{ t: '20:44', w: ['vineyard', 'vineyard', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar', 'vinegar'] },
		],
	},

	// "The parable of the ___": the auditor's log-probabilities for the two words (natural log)
	delta: { context: 'The parable of the', page: 'vinegar', machine: 'vineyard', lpPage: -10.9154, lpMachine: -3.7508 },

	// The title slide's margin: invisible substitutions from our IAM runs, each a one- or
	// two-letter change toward the more expected word (delta > 0). page = the reference word,
	// model = what a vision-language model wrote; n = how often VLMs made exactly this change;
	// eg = one instance (model, IAM row index, delta). Source: zenodo_v2/data_scored/substitutions.csv,
	// rows with error_type SEMANTIC.
	margin: [
		{ page: 'dearer', model: 'clearer', n: 6, eg: ['Qwen3-VL', 1914, 4.59] },
		{ page: 'neighbourhood', model: 'neighborhood', n: 5, eg: ['Qwen3-VL', 6388, 3.82] },
		{ page: 'taper', model: 'paper', n: 10, eg: ['Chandra', 4044, 5.55] },
		{ page: 'tommorow', model: 'tomorrow', n: 3, eg: ['Claude Opus 4.6', 9, 4.33] },
		{ page: 'slackness', model: 'blackness', n: 3, eg: ['Qwen3-VL', 436, 5.9] },
		{ page: 'parsons', model: 'persons', n: 5, eg: ['Qwen3-VL', 8844, 5.77] },
		{ page: 'colour', model: 'color', n: 8, eg: ['Qwen3-VL', 3445, 5.44] },
		{ page: 'crooks', model: 'books', n: 3, eg: ['Chandra', 3611, 5.71] },
		{ page: 'millenium', model: 'millennium', n: 4, eg: ['Qwen3-VL', 1953, 3.3] },
		{ page: 'bustle', model: 'hustle', n: 5, eg: ['Chandra', 9042, 3.67] },
		{ page: 'recognise', model: 'recognize', n: 3, eg: ['Qwen3-VL', 4092, 2.13] },
		{ page: 'glaring', model: 'glowing', n: 3, eg: ['Chandra', 2915, 2.33] },
	],
};
