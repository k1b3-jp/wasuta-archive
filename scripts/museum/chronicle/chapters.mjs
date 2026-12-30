// One chapter per wall. Post references are [story ID, author index, image number in the linked article].
export const chapters = [
	{
		title: "結成と初披露",
		years: "2015",
		lead: "NHKホールの幕が上がる前",
		intro:
			"3月29日に結成された五人が、ひと月後にはNHKホールに立つ。最初のブログで客席に呼びかけた二人と、年末にその舞台を振り返った二人。それぞれが覚えていたことをたどる。",
		frames: [
			["before", 0, 1],
			["winter", 1, 11],
			["winter", 0, 3],
		],
		tracks: ["origin-1", "origin-2"],
		links: [
			["結成日・公式プロフィール", "https://wa-suta.world/profile/"],
			["初披露・公式プロフィール", "https://wa-suta.world/tws_en/profile/"],
		],
		events: [
			{
				id: 167,
				date: "2015-04-29",
				name: "初めてのステージ",
				body: "iDOL Street Carnival 2015で初お披露目。年末の坂元葉月の記録には、この日の日付とともに三つの曲名が記されている。",
				posts: [
					["before", 0, "before"],
					["before", 1, "before"],
					["winter", 0, "later"],
					["winter", 1, "later"],
				],
				works: ["origin-2", "origin-1"],
				refs: [
					[
						"公演のグッズ告知",
						"https://www.wa-suta.world/en/goods/items.php?id=1000483",
					],
					[
						"10年後の小玉梨々華・entax",
						"https://www.entax.news/interview/202503071800.html",
					],
				],
				related: [189, "ten"],
			},
			{
				id: 189,
				date: "2015-08-29",
				name: "夏のステージと、一冊の本",
				body: "横浜アリーナの @JAM EXPO 2015。出演予定と、9月17日に告知されたライブレポート収録のファンブックを照合する。",
				works: ["origin-1"],
				docs: [
					[
						"before",
						"",
						"出演予定",
						"公式スケジュールに掲載された会場と開催日。掲載日は未確認。",
						"https://wa-suta.world/schedule/detail.php?id=1030894",
					],
					[
						"after",
						"2015-09-17",
						"公演が本になる",
						"公式がファンブックへのライブレポート収録を紹介。書籍本文は収録していない。",
						"https://wa-suta.world/news/detail.php?id=1026641",
					],
				],
				related: [167, 5],
			},
			{
				id: 568,
				date: "2015-10-05",
				name: "会場で手に取る六曲",
				body: "「いぬねこ。青春真っ盛り」をイベント会場限定のミュージックカードで発売。「Overture」から「ちいさな ちいさな」まで六つの音が並ぶ。",
				works: ["origin-1", "origin-2"],
				refs: [
					[
						"発売のお知らせ",
						"https://wa-suta.world/news/detail.php?id=1026766",
					],
				],
				related: [585],
			},
		],
	},
	{
		title: "舞台が作品になる",
		years: "2016–2018",
		lead: "同じ福岡を、二人の目から",
		intro:
			"初ワンマンとアルバムに掲げた英字の名前。各地を回ったツアーでは、同じ福岡を訪ねた二人が、客席の色と楽屋の笑顔をそれぞれのブログに残した。",
		frames: [
			["fukuoka", 0, 1],
			["fukuoka", 1, 1],
			["fukuoka", 0, 2],
		],
		tracks: ["records-1", "records-3", "records-6"],
		events: [
			{
				id: 5,
				date: "2016-02-28",
				name: "初ワンマンの予告から当日へ",
				body: "前年の告知が伝えた新曲と新衣装の初披露予定。渋谷の会場に掲げた公演名は、5月のアルバムと同じ「The World Standard」。",
				docs: [
					[
						"before",
						"2015-12-21",
						"開催決定のお知らせ",
						"翌年2月28日の初ワンマンを発表。ここでは告知段階の予定と当日の記録を区別する。",
						"https://wa-suta.world/news/detail.php?id=1030188",
					],
				],
				works: ["records-1"],
				related: [585],
			},
			{
				id: 585,
				date: "2016-05-04",
				name: "五人の名前を掲げて",
				body: "アルバム『The World Standard』でメジャーデビュー。同じ日、年表には渋谷のHMVイベントが載っている。",
				posts: [["debut", 0, "later"]],
				works: ["records-1", "records-4"],
				related: [5, "ten"],
			},
			{
				id: 41,
				date: "2017-12-02",
				name: "福岡で見えた客席の色",
				body: "パラドックス ワールドの福岡公演。地元で歌う廣川奈々聖の視線の先には、いつもより緑が目立つ客席があった。",
				posts: [["fukuoka", 0, "after"]],
				works: ["records-8"],
				related: [59],
			},
			{
				id: 59,
				date: "2018-08-12",
				name: "翌夏、楽屋で見た笑顔",
				body: "JUMPING SUMMERの福岡公演。翌日の松田美里のブログを開き、廣川が前年に書いた帰郷の記憶と読み比べる。",
				posts: [["fukuoka", 1, "after"]],
				works: ["records-3"],
				related: [41, 86],
			},
		],
	},
	{
		title: "ライブのかたち",
		years: "2019–2020",
		lead: "野外ステージから配信へ",
		intro:
			"バンドと共演した代々木公園。無観客で迎えた5周年。再び客席を前にした秋のワンマン。音を届ける場所が変わると、メンバーは何を記録したのか。",
		frames: [
			["chocolate", 0, 4],
			["six-looks", 1, 5],
			["six-looks", 0, 2],
		],
		tracks: ["live-1", "live-5", "live-6"],
		events: [
			{
				id: 86,
				date: "2019-10-08",
				name: "代々木公園、バンドと五人",
				body: "NEKONOTEBANDと共演した野外フリーライブ。前夜に坂元が紹介した演奏映像と、歌に登場する恐竜の話からたどる。",
				posts: [["chocolate", 0, "before"]],
				works: ["records-1", "live-1"],
				related: [96, 134],
			},
			{
				id: 96,
				date: "2020-03-28",
				name: "目の前に観客のいない5周年",
				body: "LINE CUBE SHIBUYAからオンライン配信。画面の向こうにいる観客を想像しながら歌った日の記憶を、5年後の廣川のブログが伝えている。",
				posts: [["shibuya", 0, "later"]],
				works: ["live-5"],
				related: [103, "ten"],
			},
			{
				id: 710,
				date: "2020-08-12",
				name: "夏のミニライブを画面越しに",
				body: "「サンデー！サンシャイン！」の配信ミニライブとオンライン特典会。年表には本編と特典会で異なる配信先が記録されている。",
				works: ["live-2"],
				related: [96, 103],
			},
			{
				id: 103,
				date: "2020-11-28",
				name: "六つの衣装で迎えた客席",
				body: "観客を迎えてのワンマン。早着替えを振り返る廣川と、衣装が舞台に映えた瞬間を覚えている松田を読み比べる。",
				posts: [
					["six-looks", 0, "after"],
					["six-looks", 1, "after"],
				],
				works: ["live-6"],
				related: [96, 117],
			},
		],
	},
	{
		title: "卒業発表と新しい作品",
		years: "2021–2022",
		lead: "五人の夏、四人の冬",
		intro:
			"ひまわりを手にした五人。坂元葉月の卒業を迎えた中野で、いつも隣にいた人の踊りを正面から見る時間があった。四人の最初の作品と、翌夏のツアーまでをたどる。",
		frames: [
			["sunflower", 0, 5],
			["nakano", 1, 1],
			["nakano", 0, 1],
		],
		tracks: ["transition-1", "transition-2", "transition-7"],
		links: [
			[
				"坂元葉月の卒業に関する公式発表",
				"https://wa-suta.world/news/detail.php?id=1092006",
			],
		],
		events: [
			{
				id: 116,
				date: "2021-12-25",
				name: "一部　ファンが選ぶ曲",
				body: "同じ日の二公演。リクエストアワーはファン投票で選ばれた曲が並ぶ。順位が発表されるたびに廣川は客席に注目していた。",
				posts: [["nakano", 0, "after"]],
				works: ["transition-1"],
				related: [117],
			},
			{
				id: 117,
				date: "2021-12-25",
				name: "二部　坂元葉月の卒業ライブ",
				body: "五人で立った中野サンプラザ。リハーサルを見つめた三品と、踊ることを振り返った坂元。二人とも12月31日にブログを残している。",
				posts: [
					["sunflower", 1, "before"],
					["nakano", 1, "after"],
					["nakano", 2, "after"],
					["eighth-year", 1, "later"],
				],
				works: ["transition-1", "transition-2"],
				related: [116, 120],
			},
			{
				id: 120,
				date: "2022-03-26",
				name: "7周年、ツアーの知らせ",
				body: "豊洲PITで迎えた7周年。公演当日の発表と、翌日に廣川が記した一番の喜びを読み分ける。",
				posts: [
					["tour-news", 0, "day"],
					["tour-news", 1, "after"],
					["eighth-year", 0, "after"],
				],
				works: ["transition-5"],
				related: [125, 134],
			},
			{
				id: 125,
				date: "2022-08-11",
				name: "四都市を結んだ夏の最終日",
				body: "東京のツアー最終日。Xで告知された六曲のダンス動画と、翌日のブログで語られたメドレー。同じ曲数が別の場面を指している。",
				posts: [
					["tour-final", 0, "day"],
					["tour-final", 1, "after"],
				],
				works: ["transition-7", "transition-3"],
				related: [120, 134],
			},
		],
	},
	{
		title: "曲で過去をたどる",
		years: "2023–2024",
		lead: "姿が見える前に、声が届く",
		intro:
			"Zepp羽田で声出しが解禁された8周年。最初の曲は2019年の「遮二無二 生きる！」だった。夏の歌や生誕ライブを手掛かりに、過去の一曲を今の耳で聴き直す。",
		frames: [
			["cheers", 0, 1],
			["birthday", 0, 2],
			["cheers", 0, 49],
		],
		tracks: ["live-1", "revisit-1", "revisit-3"],
		events: [
			{
				id: 134,
				date: "2023-03-26",
				name: "8周年、戻ってきた歓声",
				body: "年末に廣川が振り返ったのは、登場する前から聞こえたファンの声。客席と重なる歌の記憶を、2019年の音源と照らし合わせる。",
				posts: [["cheers", 0, "later"]],
				works: ["live-1", "revisit-1"],
				related: [86, 96, "ten"],
			},
			{
				id: "birthday",
				date: "2024-05-26",
				kind: "掲載日",
				name: "生誕ライブで重なった衣装",
				body: "廣川のブログの公開日を起点に、生誕ライブでの衣装の取り合わせを読む。公演日とは区別して展示している。",
				posts: [["birthday", 0, "day"]],
				works: ["revisit-5"],
				related: [134],
			},
		],
	},
	{
		title: "10周年と、はじまりの記憶",
		years: "2025",
		lead: "同じホール、五年越しの声",
		intro:
			"十周年にひらがなで歌ったグループの名前。初披露のNHKホールを語る小玉のインタビューを経て、5周年と10周年の二度のLINE CUBE SHIBUYAを聴き比べる。",
		frames: [
			["shibuya", 0, 1],
			["shibuya", 0, 11],
			["shibuya", 0, 6],
		],
		tracks: ["anniversary-1", "anniversary-4"],
		links: [
			[
				"小玉梨々華の回想・entax（2025年3月7日掲載）",
				"https://www.entax.news/interview/202503071800.html",
			],
		],
		events: [
			{
				id: "ten",
				date: "2025-03-29",
				name: "10周年、三階まで響いた声",
				venue: "LINE CUBE SHIBUYA",
				body: "5周年と同じ会場に立った四人。廣川は公演から一か月後、曲を選んだ理由と客席からの反応を文章に残した。",
				posts: [["shibuya", 0, "after"]],
				docs: [
					[
						"before",
						"2025-03-07",
						"十年後に語るNHKホール",
						"初披露に触れた小玉のインタビュー。掲載日と取材日は区別している。2015年末のブログと読み比べたい。",
						"https://www.entax.news/interview/202503071800.html",
					],
				],
				works: ["anniversary-1", "anniversary-4"],
				related: [96, 167, 585],
			},
		],
	},
];

// Use only information knowable on the day while paging through the record.
export const onTheDay = {
	167: "初披露の日。結成を発表した3月29日から、ちょうどひと月。初めてのブログで来場を呼びかけたNHKホールに五人が立った。",
	189: "4月のNHKホールから4か月。夏の終わり、横浜アリーナのアイドルフェスに出演した。",
	585: "アルバム『The World Standard』発売日。2月の初ワンマンと同じ言葉がジャケットを飾り、渋谷のHMVでイベントを開いた。",
	41: "「パラドックス ワールド」ツアーの福岡公演。廣川奈々聖にとって、故郷で迎えるステージだ。",
	59: "福岡での夏のツアー。前年12月のBEAT STATIONから、今回はDRUM Be-1へ。ツアータイトルにはミニアルバムと同じ「JUMPING SUMMER」が並ぶ。",
	96: "5周年の舞台はLINE CUBE SHIBUYA。客席を空けたホールから、画面の向こうのファンに歌を届けた。",
	103: "3月に無観客で歌ったLINE CUBE SHIBUYA。今度は客席に観客を迎え、六つの衣装で昼のステージに立った。",
	116: "中野サンプラザでの一部はリクエストアワー。ファンが投票で曲を選び、会場で順位が明かされた。",
	117: "リクエストアワーを終えた中野サンプラザが、坂元葉月の卒業ライブの会場に変わった。結成から一緒に歩いてきた五人で立つ最後のステージ。",
	120: "四人で迎えた7周年。豊洲PITでの公演に続いて、廣川がその日の発表を一つの投稿にまとめた。",
	125: "東京・名古屋・大阪・福岡を回った夏のツアー。最終日の東京公演で、この先のリリースやファンに会える機会が発表された。",
	134: "8周年の会場は羽田。画面越しに届けた5周年から三年を経て、客席からステージへ声が戻ってきた。",
	ten: "10周年のステージは5周年と同じLINE CUBE SHIBUYA。配信のカメラを通して観客に歌いかけたホールに、今回は三階まで客席が広がった。",
};
