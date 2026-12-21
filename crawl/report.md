# 巡回の反映 2026-12-21（PR #39）

- ブランチ: `crawl/2026-12-21`（GitHub Actions の定期実行で作成。基準は `origin/main`）
- 手順: [docs/crawler-runbook.md](../docs/crawler-runbook.md) §8.2 のとおり（`crawl:fetch` は実行していない）
- 検査: `npm run crawl:verify`（647件すべてを本文で確認、警告0件）、`npm run lint`、`npm test`（396件）、`npm run build`（エラー0件・警告0件）がすべて成功
- 表示: `dist/index.html` の「いま会える刀」は、12月21日の時点で展示中の3口（城井兼光・日本号・信房作）だけ

## 変更点（館ごと）

**データの変更なし。** 変化のあったページは、いずれも刀剣の展示に関係しない変化だった。

| 館 | 変化の内容 | 判断 |
|---|---|---|
| 東京国立博物館 | 特別展の入れ替え（「歌川広重 江戸のベストアングル」の終了、「横尾忠則 生老病死・異」の予告）、終了した展示室の会期の記載の削除。「今週の東博コレクション展」は「2026年12月16日（水）からの東博コレクション展」で「現在、ご覧いただける展示はございません。」 | 刀剣でない。刀剣室（本館3室）は、本館の展示室一覧に「2026年12月14日(月)～2027年4月25日(日)まで、本館2～3室は展示環境整備のため閉室します」とあり（前回までの巡回と同じ記載）、次の会期の作品リストはまだない。登録済みの `2026-tnm-honkan-13-1027`（〜12/13）は変えない |
| 佐野美術館 | 「隙あらば猫 町田尚子絵本原画展」（〜12/20）の終了、1月7日までの休館、2月6日の催し（募集終了） | 刀剣の展覧会でない。予告のページは「榛原―はいばら―の藝術とデザイン」で、刀剣の展覧会はない |
| 石川県立美術館 | 当日の展覧会（団体展・全国高等学校総合文化祭のプレ大会）と最終更新日 | 刀剣でない |
| 致道博物館 | 施設の一覧の並び順だけ（増えた行・消えた行とも、行の入れ替え） | 内容の変化なし |

## 要確認

1. **［東京国立博物館］刀剣室の閉室（2026-12-14〜2027-04-25）中の巡回先** — 巡回先の作品リスト（item id=8467）は、終わった会期（〜12/13）のまま。再開後の展示は「2027年3月頃の情報公開を予定」とある。
   - 本文: 「2026年12月14日(月)～2027年4月25日(日)まで、本館2～3室は展示環境整備のため閉室します。再開後の展示内容については、2027年3月頃の情報公開を予定しております。」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=hall&hid=12&lang=ja
   - 選択肢: (1) このまま巡回する（本館の展示室一覧に新しい刀剣の作品リストが出たら、差し替える） (2) item id=8467 を巡回先から外す
2. **［熱田神宮・静嘉堂文庫美術館］** — 今回も robots.txt で禁止と判定され、見送り。**2026-10-07 以降、巡回では確認できていない**（PR #29 の要確認 6 と同じ）。
3. **前回まで（PR #26・#29）の要確認は、回答待ちのまま**（この報告には再掲していない）。

## 閉じてよい PR

- **#25（巡回 2026-12-07）**: 内容は #26（12/14）以降の巡回で置き換わっている。

<!-- crawl:report:auto:start -->

## 自動生成の要約（npm run crawl:report）

### 巡回の結果（2026-12-21）

新規 0 / 変化あり 9 / 変化なし 37 / 失敗 0 / 見送り 6

| 館 | URL | 結果 |
|---|---|---|
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=hall&hid=12&lang=ja | changed（+22行 / −125行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja | changed（+2行 / −4行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=change&lang=ja | changed（+4行 / −57行） |
| tnm | https://www.tnm.jp/data/schedule.json | unchanged |
| tnm | https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja | changed（+2行 / −4行） |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/111308.html | unchanged |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/1315.html | unchanged |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/kusanagi/ | skipped（robots.txt で禁止されています） |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/schedule/index02.html | skipped（robots.txt で禁止されています） |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/schedule/ | skipped（robots.txt で禁止されています） |
| touken-museum | https://www.touken.or.jp/museum/exhibition/exhibition.html | unchanged |
| touken-museum | https://www.touken.or.jp/museum/exhibition/tabid290.html | unchanged |
| touken-museum | https://www.touken.or.jp/museum/exhibition/schedule.html | unchanged |
| touken-museum | https://www.touken.or.jp/museum/information/admission.html | unchanged |
| touken-museum | https://www.touken.or.jp/access/ | unchanged |
| touken-museum | https://www.touken.or.jp/Portals/0/pdf/museum/%E8%99%8E%E5%BE%B9%E3%81%A8%E5%8A%A9%E5%BA%83_%E5%88%80%E5%89%A3%E5%8D%9A%E7%94%A8%E7%9B%AE%E9%8C%B2.pdf | unchanged |
| seikado-bunko-art-museum | https://www.seikado.or.jp/exhibition/schedule/ | skipped（robots.txt で禁止されています） |
| seikado-bunko-art-museum | https://www.seikado.or.jp/exhibition/current_exhibition/ | skipped（robots.txt で禁止されています） |
| seikado-bunko-art-museum | https://www.seikado.or.jp/guide/access/ | skipped（robots.txt で禁止されています） |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/exhibitions/ | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/ | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/visitor-information/ | unchanged |
| sano-art-museum | https://sanobi.or.jp/exhibition/ | changed（+4行 / −75行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/upcoming/ | changed（+12行 / −10行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/?y=2026 | changed（+5行 / −7行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/exhibition/ | changed（+8行 / −2行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/access/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/exhibitions/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/visit/access/ | unchanged |
| hayashibara-museum-of-art | https://www.hayashibara-museumofart.jp/list/exhibition/ | unchanged |
| hayashibara-museum-of-art | https://www.hayashibara-museumofart.jp/data/guide/ | unchanged |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/319657.html | unchanged |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/373411.html | unchanged |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/201121.html | unchanged |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/253394.html | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/topics/kuroda.html | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/topics/pdf/kuroda_list02.pdf | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/topics/pdf/kuroda_list03.pdf | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/topics/pdf/kuroda_list04.pdf | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/exhibition/ | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/exhibition/630/ | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/archives/leaflet/081/index.html | unchanged |
| fukuoka-city-museum | https://museum.city.fukuoka.jp/archives/leaflet/081/index02.html | unchanged |
| kyushu-national-museum | https://www.kyuhaku.jp/exhibition/exhibition_schedule.html | unchanged |
| kyushu-national-museum | https://www.kyuhaku.jp/visit/visit_top.html | unchanged |
| chido-museum | https://www.chido.jp/exhibition/ | changed（+0行 / −0行） |
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ | unchanged |
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/ | unchanged |
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-next/ | unchanged |
| shusui-museum-of-art | https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf | unchanged |
| shusui-museum-of-art | https://www.shusui-museum.jp/visit/ | unchanged |

### data/exhibitions.json

追加 0件 / 変更 0件 / 削除 0件

### data/venues.json

追加 0件 / 変更 0件 / 削除 0件

### data/smiths.json

追加 0件 / 変更 0件 / 削除 0件

### data/swords.json

追加 0件 / 変更 0件 / 削除 0件

<!-- crawl:report:auto:end -->
