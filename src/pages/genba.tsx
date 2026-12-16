import { useEffect, useMemo, useState, type CSSProperties } from "react";
import DefaultLayout from "@/components/layout/DefaultLayout";
import { NextSeo } from "@/components/seo";
import { getEvents } from "@/lib/supabase/getEvents";
import { supabase } from "@/lib/supabaseClient";
import styles from "@/styles/genba.module.scss";
import formatDate from "@/utils/formatDate";

type GenbaEvent = {
	event_id: string | number;
	event_name: string;
	date: string;
	location?: string | null;
};
type Member = { member_id: number; name: string; color?: string | null };
type Venue = { id: string; keywords: string[] };
const STORAGE_KEY = "wasuta-genba-log-v1";
const PREFECTURES = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");

type ShareImageData = { year: string; events: number; days: number; areas: string[]; favorites: string[] };

function drawWrappedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
	const lines: string[] = [];
	let line = "";
	for (const char of text) {
		const next = line + char;
		if (line && ctx.measureText(next).width > maxWidth) {
			lines.push(line);
			line = char;
			if (lines.length === maxLines) break;
		} else line = next;
	}
	if (lines.length < maxLines && line) lines.push(line);
	if (lines.length === maxLines && text.length > lines.join("").length) {
		let lastLine = lines[maxLines - 1];
		while (lastLine && ctx.measureText(`${lastLine}…`).width > maxWidth) lastLine = lastLine.slice(0, -1);
		lines[maxLines - 1] = `${lastLine}…`;
	}
	lines.forEach((value, index) => ctx.fillText(value, x, y + index * lineHeight));
}

async function createShareImage(data: ShareImageData) {
	await document.fonts?.ready;
	const canvas = document.createElement("canvas");
	canvas.width = 1200;
	canvas.height = 630;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("共有画像を作成できませんでした");

	const background = ctx.createLinearGradient(0, 0, 1200, 630);
	background.addColorStop(0, "#fff7fb");
	background.addColorStop(0.58, "#fff1f7");
	background.addColorStop(1, "#f1effa");
	ctx.fillStyle = background;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.fillStyle = "#f5a8c43d";
	ctx.beginPath();
	ctx.arc(1090, 72, 210, 0, Math.PI * 2);
	ctx.fill();

	ctx.fillStyle = "#a6537b";
	ctx.font = '900 19px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText("THE WORLD STANDARD · FAN LOG", 72, 58);
	ctx.fillStyle = "#382b35";
	ctx.font = '900 47px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText("わーすた現場ログ", 72, 100);
	ctx.fillStyle = "#d55d8d";
	ctx.font = '900 35px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText(data.year, 72, 160);

	const metrics = [
		{ value: String(data.events), label: "参加した現場" },
		{ value: String(data.days), label: "参加日数" },
		{ value: String(data.areas.length), label: "訪れたエリア" },
	];
	metrics.forEach((metric, index) => {
		const x = 72 + index * 354;
		ctx.fillStyle = "#ffffffd9";
		ctx.beginPath();
		ctx.roundRect(x, 230, 326, 152, 20);
		ctx.fill();
		ctx.fillStyle = "#c65482";
		ctx.font = '900 64px "Noto Sans JP", system-ui, sans-serif';
		ctx.fillText(metric.value, x + 24, 251);
		ctx.fillStyle = "#746773";
		ctx.font = '700 21px "Noto Sans JP", system-ui, sans-serif';
		ctx.fillText(metric.label, x + 24, 331);
	});

	ctx.fillStyle = "#594c56";
	ctx.font = '700 21px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText("訪れたエリア", 72, 416);
	ctx.fillStyle = "#746773";
	ctx.font = '600 21px "Noto Sans JP", system-ui, sans-serif';
	drawWrappedText(ctx, data.areas.length ? data.areas.join("・") : "これから記録しよう", 72, 452, 1056, 31, 2);
	ctx.fillStyle = "#594c56";
	ctx.font = '700 21px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText("推しメン", 72, 528);
	ctx.fillStyle = "#746773";
	ctx.font = '600 21px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText(data.favorites.length ? data.favorites.join("・") : "未設定", 190, 528);
	ctx.fillStyle = "#a6537b";
	ctx.font = '700 17px "Noto Sans JP", system-ui, sans-serif';
	ctx.textAlign = "right";
	ctx.fillText("#わーすた現場ログ  ·  wasuta-archive.com/genba", 1128, 574);
	ctx.textAlign = "left";

	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
	if (!blob) throw new Error("共有画像を作成できませんでした");
	return new File([blob], `wasuta-genba-${data.year}.png`, { type: "image/png" });
}

const VENUE_AREAS: Record<string, string> = {
	paris: "海外", madrid: "海外", bangkok: "海外", taipei: "海外", shanghai: "海外", hongkong: "海外", singapore: "海外", manila: "海外", hochiminh: "海外", kuala: "海外", montreal: "海外", losangeles: "海外", hawaii: "海外", brazil: "海外", mongolia: "海外", korea: "海外",
	odaiba: "東京都", toyosu: "東京都", shinjuku: "東京都", shibuya: "東京都", harajuku: "東京都", shinagawa: "東京都", akasaka: "東京都", roppongi: "東京都", shinkiba: "東京都", ebisu: "東京都", akihabara: "東京都", yoyogi: "東京都", nakano: "東京都", daikanyama: "東京都", shirokane: "東京都", shimokitazawa: "東京都", ikebukuro: "東京都", tokyo_other: "東京都",
	makuhari: "千葉県", saitama: "埼玉県", yokohama: "神奈川県", kawasaki: "神奈川県", kanagawa_other: "神奈川県", nagoya: "愛知県", osaka_namba: "大阪府", osaka_umeda: "大阪府", osaka_other: "大阪府", kobe: "兵庫県", kyoto: "京都府", shiga: "滋賀県", fukuoka: "福岡県", saga: "佐賀県", kumamoto: "熊本県", kagoshima: "鹿児島県", okinawa: "沖縄県", sapporo: "北海道", sendai: "宮城県", aomori: "青森県", hiroshima: "広島県", yamanashi: "山梨県", shizuoka: "静岡県", ishikawa: "石川県", gunma: "群馬県", ibaraki: "茨城県",
};

function getPrefecture(location = "", eventName = "", venues: Venue[] = []) {
	const normalized = location.normalize("NFKC");
	const prefecture = PREFECTURES.find((item) => normalized.includes(item));
	if (prefecture) return prefecture;
	const eventText = `${location} ${eventName}`.normalize("NFKC");
	const eventPrefecture = PREFECTURES.find((item) => eventText.includes(item));
	if (eventPrefecture) return eventPrefecture;
	if (/(海外|台湾|台灣|台北|taipei|nuzone|バンコク|韓国|ソウル|香港|hong kong|シンガポール|タイ|thai|中国|マニラ|ベトナム|ハワイ)/i.test(eventText)) return "海外";
	const aliases: Array<[string, string[]]> = [
		["東京都", ["汐留", "上野", "西麻布", "九段", "吉祥寺", "昭島", "秋葉原", "渋谷", "Shibuya", "Tokyo", "品川", "新宿", "お台場", "有明", "六本木", "池袋", "原宿"]],
		["千葉県", ["稲毛", "幕張", "舞浜"]],
		["埼玉県", ["ベルーナ", "大宮", "さいたま", "川越"]],
		["大阪府", ["泉南", "なんば", "大阪", "梅田"]],
		["愛知県", ["名古屋", "愛知", "JAMMIN", "栄", "大須"]],
		["広島県", ["広島", "LIVE VANQUISH"]],
	];
	for (const [area, keywords] of aliases) {
		if (keywords.some((keyword) => eventText.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()))) return area;
	}
	// 会場マスタのキーワードを使い、住所が省略されたイベントも会場の所在地へ分類する。
	const matchedVenue = venues
		.flatMap((venue) => venue.keywords.map((keyword) => ({ venue, keyword: keyword.normalize("NFKC") })))
		.filter(({ keyword }) => keyword.length >= 2 && normalized.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()))
		.sort((a, b) => b.keyword.length - a.keyword.length)[0]?.venue;
	return (matchedVenue && VENUE_AREAS[matchedVenue.id]) || "その他";
}

export default function GenbaPage() {
	const [events, setEvents] = useState<GenbaEvent[]>([]);
	const [members, setMembers] = useState<Member[]>([]);
	const [venues, setVenues] = useState<Venue[]>([]);
	const [attended, setAttended] = useState<string[]>([]);
	const [favorites, setFavorites] = useState<number[]>([]);
	const [name, setName] = useState("");
	const [year, setYear] = useState(String(new Date().getFullYear()));
	const [month, setMonth] = useState("all");
	const [prefecture, setPrefecture] = useState("all");
	const [keyword, setKeyword] = useState("");
	const [checkedOnly, setCheckedOnly] = useState(false);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [shareFeedback, setShareFeedback] = useState("");
	const [ready, setReady] = useState(false);

	useEffect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
			setAttended(Array.isArray(saved.attended) ? saved.attended.map(String) : []);
			setFavorites(Array.isArray(saved.favorites) ? saved.favorites : []);
			setName(typeof saved.name === "string" ? saved.name : "");
		} catch { /* Ignore malformed local-only records. */ }
		setReady(true);
	}, []);

	useEffect(() => {
		let active = true;
		(async () => {
			setLoading(true);
			setError("");
			try {
				const [allEvents, memberResult, venueResult] = await Promise.all([
					(async () => {
						const rows: GenbaEvent[] = [];
						for (let start = 0; ; start += 500) {
							const page = await getEvents({ start, end: start + 499, pagination: true, sortBy: "date", ascending: true });
							rows.push(...(page || []));
							if (!page || page.length < 500) break;
						}
						return rows;
					})(),
					supabase.from("members").select("member_id,name,color").order("member_id"),
					supabase.from("venues").select("id,keywords"),
				]);
				if (!active) return;
				setEvents(allEvents);
				setMembers((memberResult.data || []) as Member[]);
				setVenues((venueResult.data || []) as Venue[]);
				if (memberResult.error) console.warn("メンバー情報を取得できませんでした", memberResult.error.message);
				if (venueResult.error) console.warn("会場情報を取得できませんでした", venueResult.error.message);
			} catch (cause) {
				if (active) setError(cause instanceof Error ? cause.message : "イベントを読み込めませんでした");
			} finally { if (active) setLoading(false); }
		})();
		return () => { active = false; };
	}, []);

	useEffect(() => {
		if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify({ attended, favorites, name }));
	}, [ready, attended, favorites, name]);

	const years = useMemo(() => [...new Set(events.map((event) => String(new Date(event.date).getFullYear())))].sort((a, b) => Number(b) - Number(a)), [events]);
	const yearEvents = useMemo(() => events.filter((event) => String(new Date(event.date).getFullYear()) === year), [events, year]);
	const filteredEvents = useMemo(() => yearEvents.filter((event) => {
		const date = new Date(event.date);
		const place = getPrefecture(event.location || "", event.event_name, venues);
		return (month === "all" || String(date.getMonth() + 1) === month) && (prefecture === "all" || place === prefecture) && (!checkedOnly || attended.includes(String(event.event_id))) && (!keyword || `${event.event_name} ${event.location || ""}`.toLowerCase().includes(keyword.toLowerCase()));
	}), [yearEvents, month, prefecture, checkedOnly, attended, keyword, venues]);
	const attendedEvents = yearEvents.filter((event) => attended.includes(String(event.event_id)));
	const attendedDays = new Set(attendedEvents.map((event) => new Date(event.date).toDateString())).size;
	const prefectureCounts = attendedEvents.reduce<Record<string, number>>((counts, event) => { const place = getPrefecture(event.location || "", event.event_name, venues); counts[place] = (counts[place] || 0) + 1; return counts; }, {});
	const visitedAreas = Object.keys(prefectureCounts).filter((place) => place !== "その他");
	const favoriteNames = members.filter((member) => favorites.includes(member.member_id)).map((member) => member.name);
	const shareUrl = "https://www.wasuta-archive.com/genba";
	const shareText = [
		`わーすた現場ログ ${year} 🐱🌎`,
		`${attendedEvents.length}現場 / ${attendedDays}日参加`,
		visitedAreas.length ? `訪れたエリア：${visitedAreas.join("・")}` : "",
		favoriteNames.length ? `推しメン：${favoriteNames.join("・")}` : "",
		"#わーすた現場ログ #わーすた",
		shareUrl,
	].filter(Boolean).join("\n");
	const toggle = (id: string) => setAttended((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
	const copyShareText = async () => {
		try {
			await navigator.clipboard.writeText(shareText);
		} catch {
			const textarea = document.createElement("textarea");
			textarea.value = shareText;
			textarea.style.position = "fixed";
			document.body.appendChild(textarea);
			textarea.select();
			const copied = document.execCommand("copy");
			textarea.remove();
			if (!copied) {
				setShareFeedback("コピーできませんでした。ブラウザの共有ボタンをお試しください。");
				return;
			}
		}
		setShareFeedback("共有文をコピーしました");
	};
	const getShareImage = () => createShareImage({ year, events: attendedEvents.length, days: attendedDays, areas: visitedAreas, favorites: favoriteNames });
	const downloadShareImage = async () => {
		try {
			const file = await getShareImage();
			const objectUrl = URL.createObjectURL(file);
			const link = document.createElement("a");
			link.href = objectUrl;
			link.download = file.name;
			link.click();
			window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
			setShareFeedback("共有画像を保存しました");
		} catch (cause) {
			setShareFeedback(cause instanceof Error ? cause.message : "画像を保存できませんでした");
		}
	};
	const shareWithDevice = async () => {
		try {
			const file = await getShareImage();
			if (navigator.share && navigator.canShare?.({ files: [file] })) {
				await navigator.share({ title: `わーすた現場ログ ${year}`, text: shareText, files: [file] });
				setShareFeedback("共有しました");
				return;
			}
			const objectUrl = URL.createObjectURL(file);
			const link = document.createElement("a");
			link.href = objectUrl;
			link.download = file.name;
			link.click();
			window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
			setShareFeedback("この環境では画像共有に対応していないため、PNGを保存しました");
		} catch (cause) {
			if (cause instanceof Error && cause.name !== "AbortError") setShareFeedback(cause.message || "画像を共有できませんでした");
		}
	};
	const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText.replace(`\n${shareUrl}`, ""))}&url=${encodeURIComponent(shareUrl)}`;

	return <>
		<NextSeo title={`現場ログ ${year}`} description="わーすたのイベント記録から、参加した現場をチェックして一年の思い出を振り返ろう。" />
		<DefaultLayout>
			<div className={styles.page}>
				<header className={styles.hero}>
					<div className={styles.heroInner}>
						<p className={styles.eyebrow}>THE WORLD STANDARD · FAN LOG</p>
						<h1>わーすた現場ログ <span>{year}</span></h1>
						<p>行った現場をチェックして、わーすたと過ごした一年を記録しよう。</p>
						<div className={styles.stats}><div><strong>{attendedEvents.length}</strong><span>参加した現場</span></div><div><strong>{new Set(attendedEvents.map((event) => new Date(event.date).toDateString())).size}</strong><span>参加日数</span></div><div><strong>{Object.keys(prefectureCounts).filter((key) => key !== "その他").length}</strong><span>訪れたエリア</span></div></div>
					</div>
				</header>
				<main className={styles.main}>
					<section className={`${styles.card} ${styles.shareCard}`} aria-labelledby="share-title">
						<div className={styles.sectionHeading}><div><p className={styles.kicker}>YOUR YEAR IN WASUTA</p><h2 id="share-title">{year}年のリザルト</h2></div><p>参加した現場の記録をシェアしよう。</p></div>
						<div className={styles.shareResult}>
							<div className={styles.shareResultHeader}><span>THE WORLD STANDARD</span><strong>わーすた現場ログ</strong></div>
							<div className={styles.shareStats}><div><strong>{attendedEvents.length}</strong><span>現場</span></div><div><strong>{attendedDays}</strong><span>参加日</span></div><div><strong>{visitedAreas.length}</strong><span>訪れたエリア</span></div></div>
							<div className={styles.shareMeta}><span>{favoriteNames.length ? `推しメン：${favoriteNames.join("・")}` : "推しメン未設定"}</span><span>{year} · #わーすた現場ログ</span></div>
						</div>
						<div className={styles.shareActions}>
							<button type="button" onClick={shareWithDevice}>画像を共有</button>
							<button type="button" className={styles.copyButton} onClick={downloadShareImage}>画像を保存</button>
							<a href={xShareUrl} target="_blank" rel="noopener noreferrer">Xに投稿</a>
							<button type="button" className={styles.copyButton} onClick={copyShareText}>共有文をコピー</button>
							{shareFeedback && <span role="status">{shareFeedback}</span>}
						</div>
						<p className={styles.shareNote}>端末の共有機能では、画像と共有文を一緒に送れます。X投稿画面には画像が自動添付されないため、保存したPNGを添付してください。名前や個別の参加記録は共有しません。</p>
					</section>
					<section className={styles.card} aria-labelledby="member-title">
						<div className={styles.sectionHeading}><div><p className={styles.kicker}>MY WASUTA PASS</p><h2 id="member-title">わーすたパス</h2></div><p>推しメンと名前を登録して、自分だけのログに。</p></div>
						<label className={styles.nameField}>なまえ・ハンドル<input value={name} onChange={(event) => setName(event.target.value)} placeholder="例：わーすた大好き" maxLength={40} /></label>
						<div className={styles.memberTitle}>推しメン</div>
						<div className={styles.memberList}>{members.map((member) => <label className={styles.member} key={member.member_id}><input type="checkbox" checked={favorites.includes(member.member_id)} onChange={() => setFavorites((current) => current.includes(member.member_id) ? current.filter((id) => id !== member.member_id) : [...current, member.member_id])} /><span style={{ "--member-color": member.color || "#ee6a99" } as CSSProperties}>{member.name}</span></label>)}</div>
					</section>
					<section className={styles.card} aria-labelledby="area-title"><div className={styles.sectionHeading}><div><p className={styles.kicker}>YOUR JOURNEY</p><h2 id="area-title">訪れたエリア</h2></div><p>参加した現場の会場情報から集計します。</p></div>{Object.keys(prefectureCounts).length ? <div className={styles.areaList}>{Object.entries(prefectureCounts).sort((a,b) => b[1]-a[1]).map(([place,count]) => <span key={place}>{place}<b>{count}</b></span>)}</div> : <p className={styles.emptyArea}>現場にチェックすると、訪れたエリアが表示されます。</p>}</section>
					<section className={`${styles.card} ${styles.listCard}`} aria-labelledby="list-title">
						<div className={styles.sectionHeading}><div><p className={styles.kicker}>LIVE & EVENT ARCHIVE</p><h2 id="list-title">現場リスト</h2></div><p>行った現場にチェック。記録はこの端末のブラウザに保存されます。</p></div>
						<div className={styles.filters}><input aria-label="イベント検索" type="search" placeholder="イベント名・会場で検索" value={keyword} onChange={(event) => setKeyword(event.target.value)} /><select aria-label="年" value={year} onChange={(event) => setYear(event.target.value)}>{years.map((value) => <option key={value}>{value}</option>)}</select><select aria-label="月" value={month} onChange={(event) => setMonth(event.target.value)}><option value="all">全月</option>{Array.from({length:12},(_,index) => <option key={index+1} value={String(index+1)}>{index+1}月</option>)}</select><select aria-label="エリア" value={prefecture} onChange={(event) => setPrefecture(event.target.value)}><option value="all">全エリア</option>{[...PREFECTURES,"海外","その他"].map((place) => <option key={place}>{place}</option>)}</select><label className={styles.checkedFilter}><input type="checkbox" checked={checkedOnly} onChange={(event) => setCheckedOnly(event.target.checked)} />参加済みだけ</label></div>
						<div className={styles.listHeading}><h3>{year}年のイベント</h3><span>{filteredEvents.length}件</span></div>
						{loading && <div className={styles.message}>イベントを読み込んでいます…</div>}{error && <div className={styles.message}>イベントを読み込めませんでした。時間をおいて再読み込みしてください。</div>}{!loading && !error && filteredEvents.length === 0 && <div className={styles.message}>条件に合うイベントはありません。</div>}
						<div className={styles.eventList}>{filteredEvents.map((event) => { const id = String(event.event_id); const date = new Date(event.date); return <label key={id} className={`${styles.event} ${attended.includes(id) ? styles.eventChecked : ""}`}><input type="checkbox" checked={attended.includes(id)} onChange={() => toggle(id)} /><span className={styles.eventDate}>{formatDate(event.date)}</span><span className={styles.eventText}><strong>{event.event_name}</strong><small>{event.location || "会場情報なし"}</small></span><span className={styles.eventMonth}>{date.getMonth()+1}月</span></label>; })}</div>
						<p className={styles.note}>本サービスに登録されたイベント記録を表示しています。参加チェック・名前・推しメンの情報は、このブラウザ内に保存されます。</p>
					</section>
				</main>
			</div>
		</DefaultLayout>
	</>;
}
