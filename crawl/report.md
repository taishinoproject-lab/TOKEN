# 巡回の反映 2026-12-22（PR #44、手動実行）

- ブランチ: `crawl/2026-12-22`（`GEMINI_API_KEY` の登録後に、自動抽出の動作確認のため手動で実行）
- 自動抽出: 成功（モデル `gemini-3.8-flash`、API の呼び出し6回）。追加した展覧会・会期の変更の候補・照合で落ちたものは、いずれも0件
- D-028 で加えた7館: GitHub Actions から、すべて取得できた（失敗・見送りなし）
- 検査: `npm run crawl:verify`（警告0件）が成功

## 変更点

**データの変更なし。** 変化はいずれも刀剣の展示に関係しない。

| 館 | 変化の内容 |
|---|---|
| 東京国立博物館 | 展示室一覧のページで、本館2階・1階の展示室の行が戻った（12/21 の取得では一時的に消えていた）。刀剣室（本館3室）は引き続き 2027-04-25 まで閉室 |
| 佐野美術館 | ページの日付表示だけ |
| 石川県立美術館 | 「〇月〇日の展覧会」の日付だけ |
| 京都国立博物館 | 名品ギャラリーの各展示が「開催予定」から「開催中」に変わった。刀剣の展示はない（登録済みの京博の展覧会もない） |
| 致道博物館 | 行の並び順だけ |
| 皇居三の丸尚蔵館 | 休館日の表記（「休館」→「臨時休館」） |
| 靖國神社 遊就館 | お知らせの並び（奉納新春刀剣展のお知らせはそのまま） |

## 要確認

なし。静嘉堂文庫美術館は今回も robots.txt で禁止と判定され、見送り（熱田神宮は今回は取得できた）。

<!-- crawl:report:auto:start -->

## 自動生成の要約（npm run crawl:report）

### 巡回の結果（2026-12-22）

新規 0 / 変化あり 9 / 変化なし 48 / 失敗 0 / 見送り 3

| 館 | URL | 結果 |
|---|---|---|
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=hall&hid=12&lang=ja | changed（+162行 / −0行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja | unchanged |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=change&lang=ja | unchanged |
| tnm | https://www.tnm.jp/data/schedule.json | unchanged |
| tnm | https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja | unchanged |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/111308.html | unchanged |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/1315.html | unchanged |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/kusanagi/ | unchanged |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/schedule/index02.html | unchanged |
| atsuta-jingu | https://www.atsutajingu.or.jp/houmotukan_kusanagi/schedule/ | unchanged |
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
| sano-art-museum | https://sanobi.or.jp/exhibition/ | changed（+1行 / −1行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/upcoming/ | changed（+1行 / −1行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/?y=2026 | changed（+1行 / −1行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/exhibition/ | changed（+1行 / −1行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/access/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/exhibitions/ | changed（+11行 / −11行） |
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
| kuwana-city-museum | https://www.city.kuwana.lg.jp/hakubutukan/bunka/bunkashisetsu/2026calendar.html | unchanged |
| nagano-art-museum | https://nagano.art.museum/exhibition/exhibit2027_meitomonogatari | unchanged |
| shozokan | https://shozokan.nich.go.jp/exhibitions/2027swords | changed（+3行 / −3行） |
| kitano-tenmangu | https://kitanotenmangu.or.jp/guidance/houmotsuden/ | unchanged |
| kasugataisha-museum | https://www.kasugataisha.or.jp/museum/exhibitions/ | unchanged |
| fukuyama-castle-museum | https://fukuyamajo.jp/event/ | unchanged |
| yushukan | https://www.yasukuni.or.jp/yusyukan/ | changed（+2行 / −2行） |
| yushukan | https://www.yasukuni.or.jp/yusyukan/news_detail.html?id=739 | unchanged |

### data/exhibitions.json

追加 0件 / 変更 0件 / 削除 0件

### data/venues.json

追加 0件 / 変更 0件 / 削除 0件

### data/smiths.json

追加 0件 / 変更 0件 / 削除 0件

### data/swords.json

追加 0件 / 変更 0件 / 削除 0件

<!-- crawl:report:auto:end -->
