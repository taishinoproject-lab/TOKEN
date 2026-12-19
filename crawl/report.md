# 巡回の反映 2026-12-18（PR #29）

- ブランチ: `crawl/2026-12-18`（GitHub Actions が手動実行で作成。基準は `origin/main`）
- 秋水美術館（D-025）の初回の巡回。**巡回用の User-Agent で、4ページとも取得できた。**
- 手順: [docs/crawler-runbook.md](../docs/crawler-runbook.md) §8.2 のとおり。追加した巡回先1件だけ、`crawl:fetch -- --venue shusui-museum-of-art` で取得し、`crawl/changes.json` に足した（§9.6）
- 検査: `npm run crawl:verify`（281件すべてを本文で確認）、`npm run lint`、`npm test`（337件）、`npm run build`（エラー0件、警告 101件 → 103件）がすべて成功
- 表示: 375px・1280px で、展覧会のページ・館のページ・展覧会の一覧・このサイトについて を確認（横のはみ出しなし）

## 変更点（館ごと）

| 館 | 変更 |
|---|---|
| 秋水美術館 | 開催中の「ウラもオモテも －秋水の美－」を、目録の刀剣27口とともに登録した（前期 2026-11-01〜12-20、後期 2026-12-25〜2027-02-27）。入館料と展示替えの記載がある「開催中の展覧会」のページを巡回先に加えた（4→5ページ）。館の住所に引用を付けた。刀装具など9件と、3階の「画中を旅する」（屏風・掛軸）は、刀剣でないため登録していない |
| 徳川美術館 | 名品コレクション展示の作品リスト（PDF）が、2027年1月5日〜3月28日の内容に差し替わった。刀剣4口を `2027-tokugawa-art-museum-meihin-buke-no-symbol` として登録した。終了した前の会期（〜12/13）は、値を変えず、ページから消えた引用だけを外した（§9.5。展覧会・刀匠・刀剣の計12件） |
| 東京国立博物館・石川県立美術館・ふくやま美術館・致道博物館 | 会期の終了の表記、展示室の閉室、料金の表記、並び順などの変化だけで、刀剣のデータに関係しない。データの変更なし |

## 要確認

1. **［秋水美術館］展示替えの休館（12/21〜12/24）中の表示** — 展覧会としては会期が続いているため、この4日間も一覧では「開催中」と出る。出品物は前期・後期の期間で記録した。
   - 本文: 「2026年12月21日（月）～12月24日（木）＊展示替えの為休館」 — https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/
   - 選択肢: (1) このまま (2) 区分の間の休館を「展示替え中」と表示する（別の PR）
2. **［秋水美術館］裏・表の注記** — 目録の「前期・後期」の欄の「裏 表」を、「前期は裏、後期は表を展示」と読んで注記にした（「表 裏」はその逆）。
   - 選択肢: (1) この読み方でよい (2) 注記を外す
3. **［秋水美術館］刀（`sword_id`）との結び付け** — 27口とも登録済みの刀にないため、結び付けていない。「太刀 銘 了戒（号 武蔵了戒）」は号があり、新しい刀として登録できる候補（§9.1 の A）。重要文化財の「吉家作」「次忠」「伝正宗」は、同じ表記の刀が館にほかにないことを本文から確かめられない（§9.2）。
   - 選択肢: (1) 武蔵了戒を登録する（別の PR） (2) 登録しない
4. **［秋水美術館］刀匠（`smith_id`）との結び付け** — 名前・国・時代が登録済みの刀匠と一致する則重（2口）と長谷部国重（2口）だけを結び付けた。「伝正宗」は「伝」のため付けていない。
5. **［徳川美術館］題名と刀匠** — 新しい作品リストの本文には「武家のシンボル」の見出しがなく、展覧会のページの同じ展示の名前を使った。「小脇指 銘 正宗」は、名前の一致で刀匠の正宗に結び付けた。
   - 選択肢: (1) このまま (2) 正宗の結び付けを外す
6. **［熱田神宮・静嘉堂文庫美術館］** — 今回も robots.txt を取得できず見送り。**2026-10-07 以降は確認できていない**（前回の報告の要確認 5・6 と同じ）。
7. **［佐野美術館］** — 12/14 に続き、robots.txt を取得できず見送り。開催中・開催予定の展覧会の登録はないため、データへの影響はない。
8. **前回（PR #26）の要確認 1〜4・8 は、回答待ちのまま**（この報告には再掲していない。PR #26 の本文を参照）。

<!-- crawl:report:auto:start -->

## 自動生成の要約（npm run crawl:report）

### 巡回の結果（2026-12-18）

新規 5 / 変化あり 8 / 変化なし 30 / 失敗 0 / 見送り 9

| 館 | URL | 結果 |
|---|---|---|
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=hall&hid=12&lang=ja | changed（+3行 / −2行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja | unchanged |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=change&lang=ja | unchanged |
| tnm | https://www.tnm.jp/data/schedule.json | unchanged |
| tnm | https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja | changed（+0行 / −2行） |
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
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf | changed（+180行 / −212行） |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/ | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/visitor-information/ | changed（+1行 / −6行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/ | skipped（robots.txt で禁止されています） |
| sano-art-museum | https://sanobi.or.jp/exhibition/upcoming/ | skipped（robots.txt で禁止されています） |
| sano-art-museum | https://sanobi.or.jp/exhibition/?y=2026 | skipped（robots.txt で禁止されています） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/exhibition/ | changed（+2行 / −9行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/access/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/exhibitions/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/visit/access/ | unchanged |
| hayashibara-museum-of-art | https://www.hayashibara-museumofart.jp/list/exhibition/ | unchanged |
| hayashibara-museum-of-art | https://www.hayashibara-museumofart.jp/data/guide/ | unchanged |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/319657.html | changed（+2行 / −3行） |
| fukuyama-museum-of-art | https://www.city.fukuyama.hiroshima.jp/site/fukuyama-museum/373411.html | changed（+5行 / −3行） |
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
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ | new（+101行 / −0行） |
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/ | new（+140行 / −0行） |
| shusui-museum-of-art | https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-next/ | new（+89行 / −0行） |
| shusui-museum-of-art | https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf | new（+66行 / −0行） |
| shusui-museum-of-art | https://www.shusui-museum.jp/visit/ | new（+144行 / −0行） |

### data/exhibitions.json

追加 2件 / 変更 1件 / 削除 0件

#### 追加

- **2027-tokugawa-art-museum-meihin-buke-no-symbol** 名品コレクション展示「武家のシンボル －武具・刀剣－」
  - 「名品コレクション展示は、1年を通してご覧いただけます。」 — https://www.tokugawa-art-museum.jp/exhibitions/
  - 「武家のシンボル －武具・刀剣－」 — https://www.tokugawa-art-museum.jp/exhibitions/
  - 「名品コレクション展示室 令和９年(2027) １月５日(火)～３月２８日(日) 展示期間 A:1/5(火)～2/2(火) B:2/3(水)～3/2(火) C:3/3(水)～3/28(日)」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
  - 「凡例：⦿は国宝、◎は重要文化財、〇は重要美術品を示します。」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
  - 「14 ◎ 太刀 銘 国綱 徳川吉宗(8代将軍)･家治(10代将軍)･家斉(11代将軍)所持 徳川将軍家伝来 鎌倉 13」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
  - 「15 刀 銘 以南蛮鉄於駿州越前康継 江戸 17」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
  - 「16 脇指 無銘 伝 一文字 徳川宗春(尾張家7代)所持 南北朝 14」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
  - 「17 小脇指 銘 正宗 徳川頼宣(紀伊家初代)･徳川義直(尾張家初代)所持 鎌倉 14」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
- **2026-shusui-museum-of-art-ura-mo-omote-mo** ウラもオモテも －秋水の美－
  - 「ウラもオモテも －秋水の美－ 前期：2026年11月1日（日）～12月20日（日）後期：2026年12月25日（金）～2027年2月27日（土） 2階 鑑賞室」 — https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/
  - 「入館料 一般 800（600）円、大学生以下無料」 — https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/
  - 「※ 1作品の表裏をご覧になる場合は、前期・後期両方の展示期間にご来館ください。」 — https://www.shusui-museum.jp/schedule/schedule_cat/exhibition/ex-hold/
  - 「ウラもオモテも―秋水の美― 展 示 作 品 目 録 前期 2026 年 11 月 1 日（日）～2026 年 12 月 20 日（日） 後期 2026 年 12 月 25 日（金）～2027 年 2 月 27 日（土）」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 守利 77.2 2.5 鎌倉時代初期 備中国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 則成 70.6 2.4 鎌倉時代初期 備前国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 延吉 68.8 2.2 鎌倉時代中期 大和国 犬養毅（木堂）旧蔵 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 定利 70.1 1.8 鎌倉時代前期 山城国 日州佐土原島津家伝来 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要美術品 太刀 銘 来国末 73.0 1.9 鎌倉時代後期 山城国 庄内酒井家伝来 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 太刀 銘 雲生 64.5 1.7 鎌倉時代後期 備前国 徳川家茂指料 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要美術品 太刀 銘 為長 72.9 2.1 鎌倉時代末期 備前国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 嘉元二二年五月日 中原国宗 76.1 2.7 鎌倉時代後期 備前国 秋田藩佐竹家伝来 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 短刀 銘 則重 24.5 内反り 鎌倉時代末期 越中国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 刀 無銘 則重 （金象嵌）二ツ胴落 中川勘左衛門 正宜（花押） 64.1 0.8 鎌倉時代末期 越中国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要文化財 太刀 銘 吉家作 75.75 3.0 平安時代後期 山城国 島津家伝来 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要文化財 太刀 銘 次忠 79.0 2.6 鎌倉時代初期 備中国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要文化財 脇指 無銘 伝正宗 53.3 1.4 鎌倉時代末期 相模国 裏 表」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 脇指 銘 長谷部国信 33.5 0.3 南北朝時代 山城国 徳川将軍家伝来 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 脇指 銘 長谷部国信 32.2 0.5 南北朝時代 山城国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 短刀 銘 長谷部国重 27.9 0.3 南北朝時代 山城国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 刀 金象嵌銘 長谷部国重 72.1 1.3 南北朝時代 山城国 徳川将軍家伝来 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 刀 無銘 伝江 郷義弘/鍳定本阿弥長識（花 押）と朱銘がある。 69.3 1.9 南北朝時代 越中国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 宇多国光 69.0 1.6 鎌倉時代末期 越中国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要美術品 刀 折返し銘 長州住顕国 71.2 1.8 南北朝時代 長門国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 刀 銘 備州長船住盛景 永和元年十月日 63.2 1.4 南北朝時代 備前国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 脇指 銘 備州長船倫光 貞治二年二月日 30.8 0.2 南北朝時代 貞治二年 （1363 年） 備前国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「特別重要刀剣 太刀 銘 了戒 （号 武蔵了戒） 85.4 2.4 鎌倉時代末期 山城国 宮本武蔵所用 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「刀 銘 国正 67.5 2.6 江戸時代初期 山城国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 脇指 銘 武蔵大掾藤原忠廣 寛永六年二月吉日（切付銘）洛陽三 条住定恒 32.45 0.6 江戸時代前期 肥前国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 刀 銘 越後守包貞 76.6 0.9 江戸時代前期 摂津国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf
  - 「重要刀剣 刀 銘 河内守国助 76.0 1.0 江戸時代前期 摂津国 表 裏」 — https://www.shusui-museum.jp/cms/wp-content/uploads/2026/10/%E5%B1%95%E7%A4%BA%E4%BD%9C%E5%93%81%E7%9B%AE%E9%8C%B2.pdf

#### 変更

- **2026-tokugawa-art-museum-meihin-buke-no-symbol** 名品コレクション展示「武家のシンボル －武具･刀剣－」
  - 根拠の引用:
    - 「凡例：⦿は国宝、◎は重要文化財、〇は重要美術品を示します。」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf

### data/venues.json

追加 0件 / 変更 1件 / 削除 0件

#### 変更

- **shusui-museum-of-art** 
  - `crawl`: {"enabled":true,"notes":"巡回先: 展覧会一覧、次回の展覧会、展示作品目録（PDF）、来館のご案内。旧称は森記念秋水美術館"} → {"enabled":true,"notes":"巡回先: 展覧会一覧、開催中の展覧会、次回の展覧会、展示作品目録（PDF）、来館のご案内。旧称は森記念秋水美術…
  - 根拠の引用:
    - 「〒930-0066 富山県富山市千石町1丁目3番6号」 — https://www.shusui-museum.jp/visit/

### data/smiths.json

追加 0件 / 変更 2件 / 削除 0件

#### 変更

- **sukezane** 
- **chikamura** 

### data/swords.json

追加 0件 / 変更 2件 / 削除 0件

#### 変更

- **sukezane-katana-1** 
  - 根拠の引用:
    - 「凡例：⦿は国宝、◎は重要文化財、〇は重要美術品を示します。」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf
- **chikamura-tachi-1** 
  - 根拠の引用:
    - 「凡例：⦿は国宝、◎は重要文化財、〇は重要美術品を示します。」 — https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf

<!-- crawl:report:auto:end -->
