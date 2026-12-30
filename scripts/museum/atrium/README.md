# わーすたの10年展　ガラスの回廊

所有者の手元で確認するための3D企画室。六角形の室内に6年代を配置した。天窓、吹き抜け、中央モニュメント、展示壁、額と銘板はこの版のためにBlenderで生成する。衣装は前作の造形を引き継いだ解釈模型で、着用者や特定公演を断定しない。

## 展示と出典

- 各壁面では額3枚と模型2着を並べる。左右は公式ディスコグラフィー、中央は記事本文に含まれる写真。初期の18枚には個別の出典、名義、掲載日または発売日を持たせた。記事の公開日と撮影日は区別する。
- HTMLの「写真と音楽」「ブログ・X」で、個別画像を選び左右の額に掛けられる。紫の銘板は比較のために置いた資料。掛け替えは閲覧中だけ有効。左と右は独立しており、元の対応は「比較を終了」で復帰する。
- ブログ本文の掲載順で画像を指定する。Xの添付画像は未確認。Xの要約とリンクはそのまま残し、翌日のブログ写真は当該ブログの記事にのみ表示する。
- 出典ページとApple Music以外は通信不要。ジャケット64点、ブログ25記事から選んだ55点を画角を保った閲覧用サイズで組み込む。公開許諾を示すものではない。画像、誌面、モデル、撮影記録はリポジトリ外の本人用保管に限定。研究DBや投稿原文の読み込みはない。

## 再生成

リポジトリ直下で実行。Blender 4.3、Node.js 24、Python 3.12、Pillow、ImageMagick、Noto CJK、curl を使用。確認用の撮影には Playwright WebKit を使う。

```sh
npm install --prefix .local/museum/checks three@0.180.0 esbuild@0.25.10
npm run museum:atrium -- --stills
npm run test:museum
```

生成先は `.local/museum/atrium/`。初回は公開資料を取得する。取得処理は掲載元、記事ID、掲載日を照合し、当該記事内の画像だけを対象にする。原典を変更した場合は画像の順番と内容を再確認してから `prepare.py` の選択を更新する。確認済みの `sources.json` と画像が手元にある場合、`--cached` で取得処理を省略できる。カタログを修正したときは取得をやり直す。

- `Wasuta-Rotunda.blend` のフレーム1は全景、2〜7は各展示壁。額のオブジェクトには出典のカスタムプロパティがある。
- `Wasuta-Rotunda.html` はWebGL 2とDecompressionStream対応のブラウザで開く。撮影なしで生成する場合、3D非対応環境向けの表示には既存の `still0.jpg` 〜 `still7.jpg` が使われる。写真や造形を変更したときは撮影も更新する。
- `Wasuta-Rotunda.usdz` は屋根を外して全体を見渡せる立体模型。HTMLの資料の掛け替えや音楽再生は含まない。別途NumPyとOpenUSDで作成し、パッケージと材質を検証する。

```sh
python -m pip install --target .local/museum/salon/usd numpy usd-core
PYTHONPATH=.local/museum/salon/usd python scripts/museum/atrium/quicklook.py
```
