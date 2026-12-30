# わーすたの10年展　衣装の小劇場

本人用の3D展示。生成物は `.local/museum/salon/` に保存する。過去の廊下型ツアーは比較用に残してある。研究用DB、非公開の投稿、投稿原文やジャケット画像は読み込まず、公開資料の書誌情報、写真参照先、配信IDと編集要約だけを使う。

## 再生成

リポジトリのルートで実行。Blender 4.3.2、Node.js 24 で確認した。

```sh
npm install --prefix .local/museum/checks three@0.180.0 esbuild@0.25.10
npm run museum:salon
```

- `Wasuta-Salon.blend` には6つのコレクションがある。タイムラインのフレーム1〜6が各室のカメラに対応する。静止画のレンダリングには Cycles を使う。1フレームごとに部屋が変わる。
- `room1.glb` から `room6.glb` は Blender から直接出力する。各室に2体の衣装があり、台座を残してトルソーと衣装を一緒に回せる。寸法、色、装飾は写真の特徴を比較するための表現。現物の採寸値や各メンバーの着用記録を示すものではない。
- `Wasuta-Salon.html` はモデルと表示コードを内蔵する。Safariなどの現行ブラウザでWebGL 2とgzipのDecompressionStreamが必要。公式写真は資料を開いたとき、Apple Musicはプレーヤーを選んだときに外部へ接続する。視聴条件は配信元による。
- 今回の配布用HTMLには全景の撮影画像も同梱した。再生成時は出力先にある `view1.jpg` 〜 `view6.jpg` が使われる。模型を更新した場合は下記の撮影と再梱包を行う。撮影画像がない状態の初回ビルドでは、JavaScriptが無効なときの表示は操作案内のみになる。

## iPhone用の立体模型

```sh
python -m pip install --target .local/museum/salon/usd numpy usd-core
PYTHONPATH=.local/museum/salon/usd python scripts/museum/salon/quicklook.py
```

各室のGLBから舞台装置と衣装を読み、天井と側壁を外し、縮尺を調整した卓上模型にする。`Salon-01.usdz` 〜 `Salon-06.usdz` と、6点をまとめた `Wasuta-iPhone.zip` ができる。写真、試聴、編集要約はHTMLに収録している。

## テストと撮影

PlaywrightのWebKitを有効にした環境で実行。テストでは外部通信を遮断し、ブラウザ操作と参照先の存在を確認する。配信サービスの実再生は検証範囲外。

```sh
npm run test:museum
node scripts/museum/salon/verify.cjs --stills
node scripts/museum/salon/pack.mjs
node scripts/museum/salon/verify.cjs
```
