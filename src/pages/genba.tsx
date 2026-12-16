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
const STORAGE_KEY = "wasuta-genba-log-v1";
const PREFECTURES = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");

function getPrefecture(location = "") {
	return PREFECTURES.find((prefecture) => location.includes(prefecture)) || (/(海外|台湾|台北|バンコク)/.test(location) ? "海外" : "その他");
}

export default function GenbaPage() {
	const [events, setEvents] = useState<GenbaEvent[]>([]);
	const [members, setMembers] = useState<Member[]>([]);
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
				const [allEvents, memberResult] = await Promise.all([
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
				]);
				if (!active) return;
				setEvents(allEvents);
				setMembers((memberResult.data || []) as Member[]);
				if (memberResult.error) console.warn("メンバー情報を取得できませんでした", memberResult.error.message);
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
		const place = getPrefecture(event.location || "");
		return (month === "all" || String(date.getMonth() + 1) === month) && (prefecture === "all" || place === prefecture) && (!checkedOnly || attended.includes(String(event.event_id))) && (!keyword || `${event.event_name} ${event.location || ""}`.toLowerCase().includes(keyword.toLowerCase()));
	}), [yearEvents, month, prefecture, checkedOnly, attended, keyword]);
	const attendedEvents = yearEvents.filter((event) => attended.includes(String(event.event_id)));
	const prefectureCounts = attendedEvents.reduce<Record<string, number>>((counts, event) => { const place = getPrefecture(event.location || ""); counts[place] = (counts[place] || 0) + 1; return counts; }, {});
	const toggle = (id: string) => setAttended((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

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
