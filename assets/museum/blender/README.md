# 企画展のBlender作業ファイル

現在の展示の編集は **Wasuta-Chronicle.blend** から始める。Blender 4.3.2 で全4点を保存し、再読み込みを確認した。

| ファイル | 内容 |
| --- | --- |
| Wasuta-Chronicle.blend | 最新版。6章の展示室、本、映写機、試聴席、衣装12着。フレーム1は全景、2〜7は各章 |
| Wasuta-Rotunda.blend | 前版。展示壁と衣装を同時に配置した回廊 |
| Wasuta-Salon.blend | 衣装と舞台を編集するための6つのサロン |
| wasuta-museum.blend | 初期の館内ツアーと資料室の建築 |

最新版の衣装と台座は初期状態では非表示。アウトライナーで Dress と Plinth の階層を表示し、必要に応じて Listening、Chronology、Cinema を隠す。レンダー時の表示設定も個別に切り替える。

回廊2点は額の寸法、UV、出典情報と展示用銘板を保持している。原典写真は含まない。Archive_ で始まる各額のカスタムプロパティ asset が写真ファイル名、reference が原典URL。ローカルで写真を戻すには各額のマテリアルの画像テクスチャで対応する画像を選び、別名で .local/museum/ に保存する。写真の入ったファイルはコミットしない。

[Web版の手順](../../../scripts/museum/chronicle/README.md) に従って生成すると、コードから別のファイルが作られる。ここでの手編集は自動的にWeb版へ反映されない。継続して使う変更は生成スクリプトにも反映する。

4点の元ファイルがローカルにある場合、リポジトリ直下で次を実行すると写真を除いた作業用コピーを .local/museum/workfiles/ に作成できる。手編集済みのファイルを上書きしないよう、内容を確認してから必要なものだけをこのディレクトリに移す。

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/museum/prepare-workfiles.py
```
