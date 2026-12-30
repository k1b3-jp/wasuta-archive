# わーすたの10年展　記憶の回廊

[Blender作業ファイル4点](../../../assets/museum/blender/README.md) から写真を含まない編集版を開ける。

2015年の結成から2025年の10周年までを6面の展示壁でめぐる本人用のWeb企画展。Blenderで建築と展示物を生成し、Three.jsで表示する。入口は第1章。大広間と俯瞰からも移動できる。資料検索の範囲は本展の採録分。

## まず開く

ビルド済みならリポジトリ直下で `npm run museum:preview` を実行し、同じ端末で `http://127.0.0.1:3000/` を開く。別ポートの例は `PORT=3100 npm run museum:preview`。サーバー自身にログイン機能はない。外部に公開しない。本人限定の環境で共有する場合はアクセス制御のあるポータル内で使う。

- `/#chapter/4` は「卒業発表と新しい作品」。本を押して第2部を選ぶ。同じ年の夏の発信、12月25日の記録、三品瑠香と坂元葉月のブログを順にたどる。
- `/#event/120` は7周年。Xの当日告知と翌日のブログを読み比べる。記事の写真は同じ記事の名義・掲載日で表示する。投稿の画像が未確認のときは空のままにする。
- `/#event/ten` は10周年。「一覧で見る」から5周年と初披露に戻れる。「メンバーの記録」では同じテーマの発信を並べ、写真や公式ジャケットを左右の額へ掛けられる。紫の銘板は一時的な比較資料を示す。
- 衣装は各章の2着を選択して回転・拡大できる解釈模型。実物と同一の仕様や着用を保証しない。公式の衣装名と着用日が明記された告知は作品解説で別に示す。
- しおりと閲覧した出来事はブラウザ内に保持する。音楽・映像は操作後に外部サイトのプレーヤーを開く。再生範囲は地域・ログイン・配信元の設定に依存する。作品と公演の関連付けは聴き比べ用であり、当日の演目を証明するものではない。

## 再生成

リポジトリ直下で作業する。Linux、Node.js 24、Blender 4.3、Python 3、Pillow、ImageMagick の convert、curl、Noto Sans / Serif CJK の標準フォントを使用。WebKitのシステム依存を導入した環境で次を実行する。

```sh
npm install --prefix .local/museum/checks three@0.180.0 esbuild@0.25.10 playwright@1.62.1
.local/museum/checks/node_modules/.bin/playwright install webkit
export NODE_PATH="$PWD/.local/museum/checks/node_modules"
npm run test:museum
npm run museum:chronicle
npm run museum:preview
```

初回は公開記事と公式写真を取得する。確認済みの画像は `.local/museum/atrium/` のキャッシュを再利用する。作品、記事、編集要約を更新した場合は `npm run museum:chronicle -- --refresh` で再選定する。画像が取得できない場合に備え、記事IDと写真順の対応を維持する。取得失敗時は欠損した参照を確認する。年度や人物の違う写真に置き換えない。

`.local/museum/chronicle/` に以下を生成する。同名の手編集版は先に別名で保存する。

| ファイル | 用途 |
|---|---|
| Wasuta-Chronicle.blend | テクスチャ内蔵。フレーム1が全景、2〜7が各章。Dress と Plinth は初期非表示 |
| hall.glb | 展示台と全衣装を含むWeb用モデル。表示モードで切り替える |
| web/ と assets.json | 配信用アセットと配信対象のリスト。モデルは gzip ファイルとして転送し、ブラウザで一度だけ展開 |
| Wasuta-Chronicle.html | 写真・モデル・代替画像を内蔵した単体版。JavaScriptを実行できるブラウザで開く |
| still0.jpg 〜 still25.jpg | 大広間、俯瞰、6章の壁、6組の衣装、12着の個別画像。WebGL非対応時も切替可能 |

Webのみの変更は `node scripts/museum/chronicle/pack.mjs` で再梱包し、`npm run test:chronicle` で単体版を検証する。Web版の起動後、同じマシンの別シェルでも NODE_PATH を設定し、下記を実行する。テストでは外部サイトへの送信を遮断し、プレーヤーの宛先を確認する。

```sh
CHRONICLE_URL=http://127.0.0.1:3000/ npm run test:chronicle
node scripts/museum/chronicle/walk.cjs
python -m pip install --target .local/museum/salon/usd usd-core==26.11 numpy
PYTHONPATH=.local/museum/salon/usd python scripts/museum/atrium/quicklook.py --chronicle
```

walk.cjs はWeb版の実際の額と3台の選択、読み比べ、モデル取得失敗時の代替表示を検証し、FFmpegで無音の画面集を生成する。USDZは屋根を外した歴史展示の卓上模型。Web版の操作や音声、衣装への切り替えは含まない。

## 分担と受け渡し

| 担当 | 編集箇所 | 確認事項 |
|---|---|---|
| 展示構成 | chapters.mjs、catalog.mjs | 数値IDは年表と照合。記事起点のIDは文字列。出来事の当日までに確認できた説明を onTheDay に分離 |
| 史料・メンバー | ../exhibition/voices.mjs、../atrium/sources.py、../atrium/prepare.py | posts はテーマID・0始まりの発信順・時期。frames の第3値は本文中の写真順で1始まり。原典URL、名義、日付、写真を照合 |
| 作品・衣装資料 | ../reading-room/listening/、../salon/program.mjs | 作品ID・録音ID・公式ジャケット・衣装出典を照合。資料の公開日と実際の着用日を区別 |
| 空間・造形 | ../atrium/build.py、../salon/build.py、furniture.py、labels.py | Wing、Archive、Caption、Listening、Chronology、Cinema、Plinth、Dress の命名を view.js と合わせる。全景・各章・12着を再撮影 |
| 体験・検証 | view.js、app.js、records.mjs、style.css、verify.cjs、../chronicle.test.mjs | タップとドラッグ、外部通信のタイミング、資料検索、前後の章への復帰、写真の復元を確認 |

年表は supabase/seed.sql から採録対象の公演名・日付・会場・対応する動画IDだけを取り出す。SQL全体、研究DB、X原文、DM、未確認画像、会員専用ページは成果物に含めない。公開URLの存在は転載の許諾を意味しない。取得画像、撮影画面、生成物はGit管理外に置く。担当間の受け渡しにはコードと資料IDを使い、公開や本番反映の前に別途権利を確認する。
