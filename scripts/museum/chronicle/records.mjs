export const phaseLabel = {
	before: "開催前",
	day: "当日",
	after: "終演後",
	later: "後年の回想",
};
export function phases(event) {
	return Object.keys(phaseLabel)
		.map((key) => {
			const posts = event.records.filter((r) => r.phase === key);
			const label = event.kind ? "掲載記事" : phaseLabel[key];
			return { key, label, posts };
		})
		.filter((p) => p.key === "day" || p.posts.length);
}
export function makeIndex(rooms) {
	return rooms
		.flatMap((r, i) => {
			const events = r.events.map((e) => ({
				i,
				type: "出来事",
				key: String(e.id),
				date: e.date,
				title: e.name,
				body: [
					e.day,
					e.body,
					e.venue,
					e.eventTitle,
					...e.records.map((p) => p.summary),
				].join(" "),
				authors: e.records.map((p) => p.author),
				photo: r.art[2].key,
			}));
			const posts = r.voices.flatMap((v) =>
				v.posts.map((p, j) => ({
					i,
					type: p.medium,
					key: v.id + "." + j,
					date: p.date,
					title: v.title,
					body: p.summary,
					authors: [p.author],
					photo: p.images[0]?.key,
				})),
			);
			const music = r.works.map((w) => ({
				i,
				type: "作品",
				key: w.id,
				date: w.photos[0].releaseDate,
				title: w.photos[0].work,
				body: [
					w.title,
					w.text,
					w.listen,
					...w.songs.map((s) => s[2]),
					...w.costumes.flatMap((c) => [
						c.name,
						c.event?.sourceTitle,
						c.event?.appearanceDate,
					]),
				].join(" "),
				authors: [],
				photo: w.photos[0].key,
			}));
			const costumes = r.looks.map(([title, id, work, body], k) => ({
				i,
				type: "衣装",
				key: k,
				date: r.wardrobe[k].date,
				title: work,
				body: title + " " + body,
				authors: [],
				photo: r.wardrobe[k].key,
			}));
			const videos = r.events.flatMap((e) =>
				(e.videos || []).map((video, k) => ({
					i,
					type: "映像",
					key: e.id + "." + k,
					date: e.date,
					title: e.name + "　関連映像 " + (k + 1),
					body: e.eventTitle,
					authors: [],
				})),
			);
			const refs = [
				...(r.links || []),
				...r.events.flatMap((e) => [
					...(e.refs || []),
					...e.records
						.filter((p) => p.medium === "関連資料")
						.map((p) => [p.title, p.url]),
				]),
			];
			const sources = refs.map(([title, url]) => ({
				i,
				type: "出典",
				key: url,
				date: r.years,
				title,
				body: r.title,
				authors: [],
			}));
			return [
				...events,
				...posts,
				...music,
				...costumes,
				...videos,
				...sources,
			];
		})
		.sort((a, b) => a.date.localeCompare(b.date));
}
export function filterIndex(
	entries,
	{ query = "", chapter = "", author = "", type = "" } = {},
) {
	const canon = (s) => s.normalize("NFKC").toLowerCase();
	const terms = canon(query.trim()).split(/\s+/);
	return entries.filter(
		(e) =>
			(chapter === "" || e.i === Number(chapter)) &&
			(!type || e.type === type) &&
			(!author || e.authors.includes(author)) &&
			terms.every((t) =>
				canon(
					[e.title, e.body, e.date, e.type, ...e.authors].join(" "),
				).includes(t),
			),
	);
}
