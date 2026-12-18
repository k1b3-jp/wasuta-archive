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
type EventCategoryRow = { event_id: number; event_tag_names: { name: string } };
const STORAGE_KEY = "wasuta-genba-log-v1";
const PREFECTURES = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");

type ShareImageData = { year: string; name: string; events: number; days: number; areas: Record<string, number>; months: number[]; categories: Array<{ name: string; count: number }> };

async function createShareImage(data: ShareImageData) {
	await document.fonts?.ready;
	const canvas = document.createElement("canvas");
	canvas.width = 880;
	canvas.height = 1510 + Math.ceil(data.categories.length / 2) * 48;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("共有画像を作成できませんでした");
	const pink = "#d55d8d";
	const berry = "#a6537b";
	const background = ctx.createLinearGradient(0, 0, 880, 1400);
	background.addColorStop(0, "#fff6fa");
	background.addColorStop(0.58, "#fff1f7");
	background.addColorStop(1, "#f4f1fb");
	ctx.fillStyle = background;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	const header = ctx.createLinearGradient(0, 0, 880, 245);
	header.addColorStop(0, "#d55d8d");
	header.addColorStop(1, "#a6537b");
	ctx.fillStyle = header;
	ctx.fillRect(0, 0, 880, 245);
	ctx.fillStyle = "#fff";
	ctx.font = '700 23px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText("わーすたアーカイブ", 50, 62);
	ctx.font = '900 58px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText(`現場ログ ${data.year}`, 50, 130);
	ctx.font = '500 25px "Noto Sans JP", system-ui, sans-serif';
	ctx.fillText(data.name.trim() || "名無しのわーしっぷ", 50, 188);
	const stripeColors = ["#ed6a9b", "#e987a9", "#d77ca4", "#c574a0", "#b171a0", "#92709b"];
	stripeColors.forEach((color, index) => { ctx.fillStyle = color; ctx.fillRect(index * (880 / stripeColors.length), 245, 880 / stripeColors.length + 1, 12); });
	const roundRect = (x: number, y: number, w: number, h: number, r: number, color: string) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
	const font = '"Noto Sans JP", system-ui, sans-serif';
	const metricCards = [{ value: data.events, label: "現場" }, { value: data.days, label: "日参加" }];
	metricCards.forEach((metric, index) => {
		const x = 48 + index * 400;
		roundRect(x, 285, 384, 124, 24, "#fff");
		ctx.fillStyle = berry; ctx.font = `900 68px ${font}`; ctx.fillText(String(metric.value), x + 32, 374);
		ctx.fillStyle = berry; ctx.font = `900 28px ${font}`; ctx.fillText(metric.label, x + 105, 370);
	});
	ctx.fillStyle = "#231b1d"; ctx.font = `900 27px ${font}`; ctx.fillText("行った都道府県", 50, 454);
	const tiles: Array<[string, number, number]> = [
		["北海道",11,0],["青森",11,1],["岩手",12,2],["秋田",10,2],["宮城",12,3],["山形",10,3],["福島",10,4],
		["新潟",9,4],["富山",8,5],["石川",7,5],["福井",7,6],["長野",9,5],["群馬",10,5],["栃木",11,5],["茨城",12,5],
		["岐阜",8,6],["山梨",9,6],["埼玉",10,6],["東京",11,6],["千葉",12,6],["神奈川",11,7],["静岡",10,7],
		["愛知",8,7],["三重",8,8],["滋賀",9,7],["京都",7,7],["大阪",7,8],["兵庫",6,7],["奈良",9,8],["和歌山",7,9],
		["鳥取",5,7],["島根",4,7],["岡山",5,8],["広島",4,8],["山口",3,8],["香川",5,9],["徳島",6,9],["愛媛",4,9],["高知",5,10],
		["福岡",2,9],["佐賀",1,9],["長崎",0,10],["大分",3,9],["熊本",2,10],["宮崎",3,10],["鹿児島",2,11],["沖縄",0,12],
	];
	const tileSize = 40, tileGap = 5, mapX = 90, mapY = 477;
	tiles.forEach(([label, col, row]) => {
		const fullName = label === "東京" ? "東京都" : label === "神奈川" ? "神奈川県" : label === "北海道" ? label : `${label}県`;
		const visited = Boolean(data.areas[fullName]);
		const x = mapX + col * (tileSize + tileGap), y = mapY + row * (tileSize + tileGap);
		roundRect(x, y, tileSize, tileSize, 9, visited ? pink : "#f2e4ed");
		ctx.fillStyle = visited ? "#fff" : "#91818e";
		ctx.font = `700 ${label.length > 3 ? 10 : 12}px ${font}`;
		ctx.textAlign = "center";
		ctx.fillText(label, x + tileSize / 2, y + (label.length > 3 ? 24 : 25));
	});
	ctx.textAlign = "left";
	ctx.fillStyle = "#231b1d"; ctx.font = `900 25px ${font}`; ctx.fillText("月別", 50, 1151);
	const maxMonth = Math.max(1, ...data.months);
	const chartX = 49, chartY = 1190, chartW = 782, chartH = 145, gap = 8, barW = (chartW - gap * 11) / 12;
	data.months.forEach((count, index) => {
		const x = chartX + index * (barW + gap);
		roundRect(x, chartY, barW, chartH, 12, "#f2e4ed");
		if (count > 0) {
			const height = Math.max(18, chartH * count / maxMonth);
			roundRect(x, chartY + chartH - height, barW, height, 12, pink);
			ctx.fillStyle = "#fff"; ctx.font = `800 15px ${font}`; ctx.textAlign = "center"; ctx.fillText(String(count), x + barW / 2, chartY + chartH - height + 23);
		}
		ctx.fillStyle = "#79696c"; ctx.font = `700 15px ${font}`; ctx.textAlign = "center"; ctx.fillText(`${index + 1}月`, x + barW / 2, 1360);
	});
	ctx.textAlign = "left";
	ctx.fillStyle = "#231b1d"; ctx.font = `900 25px ${font}`; ctx.fillText("カテゴリ別", 50, 1430);
	const maxCategory = Math.max(1, ...data.categories.map((category) => category.count));
	if (data.categories.length === 0) {
		ctx.fillStyle = "#79696c"; ctx.font = `500 17px ${font}`; ctx.fillText("カテゴリ登録のある現場はありません", 50, 1474);
	}
	data.categories.forEach((category, index) => {
		const column = index % 2;
		const row = Math.floor(index / 2);
		const x = 50 + column * 400;
		const y = 1450 + row * 48;
		const width = 370;
		roundRect(x, y, width, 38, 10, "#f2e4ed");
		roundRect(x, y, Math.max(42, width * category.count / maxCategory), 38, 10, "#f9d6e4");
		ctx.fillStyle = berry; ctx.font = `700 16px ${font}`; ctx.fillText(category.name, x + 13, y + 25, width - 90);
		ctx.textAlign = "right"; ctx.font = `900 17px ${font}`; ctx.fillText(`${category.count}件`, x + width - 13, y + 25); ctx.textAlign = "left";
	});
	ctx.fillStyle = pink; ctx.font = `700 14px ${font}`; ctx.fillText("#わーすた現場ログ", 50, canvas.height - 20);

	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
	if (!blob) throw new Error("共有画像を作成できませんでした");
	return new File([blob], `wasuta-genba-${data.year}.png`, { type: "image/png", lastModified: Date.now() });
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
	const [eventCategories, setEventCategories] = useState<EventCategoryRow[]>([]);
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
	const [shareImage, setShareImage] = useState<File | null>(null);
	const [shareImageUrl, setShareImageUrl] = useState("");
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
				const [allEvents, memberResult, venueResult, categoryRows] = await Promise.all([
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
					(async () => {
						const rows: EventCategoryRow[] = [];
						for (let start = 0; ; start += 500) {
							const { data, error } = await supabase
								.from("event_tags")
								.select("event_id,event_tag_names!inner(name)")
								.order("event_id")
								.order("tag_id")
								.range(start, start + 499);
							if (error) {
								console.warn("イベントカテゴリを取得できませんでした", error.message);
								break;
							}
							rows.push(...((data || []) as unknown as EventCategoryRow[]));
							if (!data || data.length < 500) break;
						}
						return rows;
					})(),
				]);
				if (!active) return;
				setEvents(allEvents);
				setMembers((memberResult.data || []) as Member[]);
				setVenues((venueResult.data || []) as Venue[]);
				setEventCategories(categoryRows);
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
	const attendedEvents = useMemo(() => yearEvents.filter((event) => attended.includes(String(event.event_id))), [yearEvents, attended]);
	const attendedDays = useMemo(() => new Set(attendedEvents.map((event) => new Date(event.date).toDateString())).size, [attendedEvents]);
	const prefectureCounts = useMemo(() => attendedEvents.reduce<Record<string, number>>((counts, event) => { const place = getPrefecture(event.location || "", event.event_name, venues); counts[place] = (counts[place] || 0) + 1; return counts; }, {}), [attendedEvents, venues]);
	const visitedAreas = useMemo(() => Object.keys(prefectureCounts).filter((place) => place !== "その他"), [prefectureCounts]);
	const favoriteNames = useMemo(() => members.filter((member) => favorites.includes(member.member_id)).map((member) => member.name), [members, favorites]);
	const monthCounts = useMemo(() => Array.from({ length: 12 }, (_, index) => attendedEvents.filter((event) => new Date(event.date).getMonth() === index).length), [attendedEvents]);
	const categoryCounts = useMemo(() => {
		const attendedIds = new Set(attendedEvents.map((event) => Number(event.event_id)));
		const counts = new Map<string, Set<number>>();
		for (const row of eventCategories) {
			if (!attendedIds.has(row.event_id) || !row.event_tag_names?.name) continue;
			const eventIds = counts.get(row.event_tag_names.name) || new Set<number>();
			eventIds.add(row.event_id);
			counts.set(row.event_tag_names.name, eventIds);
		}
		return [...counts].map(([category, ids]) => ({ name: category, count: ids.size })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"));
	}, [attendedEvents, eventCategories]);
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
	const shareImageData = useMemo(() => ({ year, name, events: attendedEvents.length, days: attendedDays, areas: prefectureCounts, months: monthCounts, categories: categoryCounts }), [year, name, attendedEvents.length, attendedDays, prefectureCounts, monthCounts, categoryCounts]);
	useEffect(() => {
		let active = true;
		setShareImage(null);
		createShareImage(shareImageData).then((file) => { if (active) setShareImage(file); }).catch((cause) => { if (active) setShareFeedback(cause instanceof Error ? cause.message : "共有画像を作成できませんでした"); });
		return () => { active = false; };
	}, [shareImageData]);
	useEffect(() => {
		if (!shareImage) {
			setShareImageUrl("");
			return;
		}
		let active = true;
		const reader = new FileReader();
		reader.onload = () => {
			if (active && typeof reader.result === "string") setShareImageUrl(reader.result);
		};
		reader.onerror = () => {
			if (active) setShareFeedback("共有画像を表示できませんでした");
		};
		reader.readAsDataURL(shareImage);
		return () => {
			active = false;
			reader.abort();
		};
	}, [shareImage]);
	const downloadShareImage = async () => {
		try {
			const file = shareImage || await createShareImage(shareImageData);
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
			const file = shareImage;
			if (!file) { setShareFeedback("共有画像を準備しています。少し待ってからお試しください。"); return; }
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
	const shareToX = async () => {
		try {
			const file = shareImage;
			if (!file) { setShareFeedback("共有画像を準備しています。少し待ってからお試しください。"); return; }
			if (navigator.share && navigator.canShare?.({ files: [file] })) {
				await navigator.share({ title: `わーすた現場ログ ${year}`, text: shareText, files: [file] });
				setShareFeedback("共有シートからXを選ぶと、画像を添付して投稿できます");
				return;
			}
			const objectUrl = URL.createObjectURL(file);
			const link = document.createElement("a");
			link.href = objectUrl;
			link.download = file.name;
			link.click();
			window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
			window.open(xShareUrl, "_blank", "noopener,noreferrer");
			setShareFeedback("この環境ではXへの画像添付共有に対応していません。保存したPNGを投稿画面で添付してください");
		} catch (cause) {
			if (cause instanceof Error && cause.name !== "AbortError") setShareFeedback(cause.message || "Xへの共有に失敗しました");
		}
	};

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
						<div className={styles.sectionHeading}><div><p className={styles.kicker}>YOUR YEAR IN WASUTA</p><h2 id="share-title">{year}年のリザルト</h2></div><p>選択内容に合わせて共有画像が更新されます。</p></div>
						<div className={styles.sharePreview}>
							{shareImageUrl ? <img src={shareImageUrl} alt={`${year}年のわーすた現場ログ共有画像`} /> : <div className={styles.sharePreviewLoading} role="status">共有画像を更新しています…</div>}
						</div>
						<div className={styles.shareActions}>
							<button type="button" onClick={shareWithDevice} disabled={!shareImage}>画像を共有</button>
							<button type="button" className={styles.copyButton} onClick={downloadShareImage} disabled={!shareImage}>画像を保存</button>
							<button type="button" className={styles.copyButton} onClick={shareToX} disabled={!shareImage}>Xに投稿（画像付き）</button>
							<button type="button" className={styles.copyButton} onClick={copyShareText}>共有文をコピー</button>
							{shareFeedback && <span role="status">{shareFeedback}</span>}
						</div>
						<p className={styles.shareNote}>対応端末では共有シートからXを選ぶと画像付きで投稿できます。名前は画像に含まれますが、個別の参加記録は共有しません。</p>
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
		<div className={styles.eventList}>{filteredEvents.map((event) => { const id = String(event.event_id); const date = new Date(event.date); return <label key={id} className={`${styles.event} ${attended.includes(id) ? styles.eventChecked : ""}`}><input type="checkbox" checked={attended.includes(id)} onChange={() => toggle(id)} /><span className={styles.eventDate}>{formatDate(event.date)}</span><span className={styles.eventText}><strong className={styles.eventName} tabIndex={0}>{event.event_name}</strong><small>{event.location || "会場情報なし"}</small></span><span className={styles.eventMonth}>{date.getMonth()+1}月</span></label>; })}</div>
						<p className={styles.note}>本サービスに登録されたイベント記録を表示しています。参加チェック・名前・推しメンの情報は、このブラウザ内に保存されます。</p>
					</section>
				</main>
			</div>
		</DefaultLayout>
	</>;
}
