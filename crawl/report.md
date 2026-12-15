# 巡回の反映 2026-12-14（PR #26）

- ブランチ: `crawl/2026-12-14`（GitHub Actions が作成。基準は `origin/main`）
- **この PR は、巡回の PR #23〜#25 を置き換えます。** 巡回は毎回 `main` のスナップショットと比べるため、11/23・11/30・12/7 の変化はこの PR の差分にも含まれています。#23 で加えた東博の出典（閉室のお知らせ）は、下の東博の変更で不要になりました。#23〜#25 を閉じる操作はオーナーが行ってください。
- 手順: [docs/crawler-runbook.md](../docs/crawler-runbook.md) §8.2 のとおり（スナップショットは 12/14 のものを使用。差し替えた巡回先1件だけ、2026-12-15 に `crawl:fetch -- --venue tokugawa-art-museum` で取得）
- 検査: `npm run crawl:verify`（253件すべてを本文で確認）、`npm run lint`、`npm test`（335件）、`npm run build`（エラー0件、警告 102件 → 101件）がすべて成功
- `dist/index.html` のトップ「いま会える刀」（基準日 12/15）: 鍋島乕徹・城井兼光・日本号・太刀 銘 信房作 の4口。会期が終わった東博の観世正宗は出ていない

## 変更点（館ごと。コミットも館ごと）

| 館 | 変更 |
|---|---|
| 東京国立博物館 | 作品リスト（item id=8467）の会期が「2026年10月27日（火） ～ 2026年12月13日（日）」に変わったため、`2026-tnm-honkan-13-1027` の**会期を 2027-01-24 → 2026-12-13 に直した**。読み取りで作っていた展示期間「12月13日まで」は、会期と同じになったため外した（11/23 の要確認 1 はこれで解消）。展示室一覧からは3室「刀剣」の欄が消えた（12/14 から本館2〜3室は閉室） |
| 備前長船刀剣博物館 | 「現在の展示」が古備前展になり、**展示品一覧（32口）が出たため、全行を引用付きで出品物にした**（`exhibits` 1件 → 32件）。刀との結び付けは、既存の No.32「太刀 銘 信房作」（当館蔵＝寄贈の重要文化財 `nobufusa-tachi-2`）だけ。ほかの31口は、指定・号が本文にないため結び付けていない（§9.1）。所蔵の「当館」は `note` で「備前長船刀剣博物館」と書いた。**コラボ企画に関わる記述は掲載していません**（D-009・D-012-4）。年間展示予定のページは、お守り刀展の「終了」の表記などだけで変更なし |
| 徳川美術館 | お知らせのページに「名刀のいろは」の展覧会ページへのリンクが出たため、§7 の注記どおり**巡回先をお知らせから展覧会ページ（`/exhibitions/%e5%90%8d…/`）に差し替えた**。`2027-tokugawa-art-museum-meito-no-iroha` の題名を本文の表記「とくびとさのび 名刀のいろは」に合わせ（ID は変更なし）、公式URL、一般料金（2,000円）、主な展示作品のうち刀剣7口を引用付きで入れた。刀との結び付けはしていない（下の要確認 2）。鉄隕石・拵・直垂は刀剣でないため入れていない。協力企業・コラボの特設サイトの記述は掲載していない。名品コレクション展示「武家のシンボル」は 12/13 に終了（作品リストPDFは変化なし、データは変更なし） |
| 致道博物館 | 館データの住所の引用（前の企画展の問合せ先の欄）がページから消えたため、開催中の企画展の主催の欄「(山形県鶴岡市家中新町10-18 ℡.0235-22-1199)」に引用を直した。住所の値は変えていない。この欄も、企画展の終了（2027-01-31）後に消える見込み |
| 石川県立・京都国立・林原・九州国立 | 展示の入れ替え（茶道具・書・工芸など）、料金の表記、リンクの追加だけで、刀剣が主題の開催中・開催予定の展覧会はない。データの変更なし |
| 刀剣博物館・福岡市博物館・ふくやま美術館 | 本文の変化なし（11/23 に見送りになった刀剣博物館・福岡市博物館は、12/14 は取得できた） |

## 要確認

1. **［東京国立博物館］平成館 考古展示室「銘文大刀と古墳時代の社会」（2026-12-08〜2027-06-20）** — 江田船山古墳出土の銀象嵌銘大刀の展示。刀剣が主題の展示か（§3.2）、古墳時代の文字資料の展示かを迷い、登録していない。
   - 本文: 「銘文大刀と古墳時代の社会」「考古展示室 2026年12月8日（火） ～ 2027年6月20日（日）」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=change&lang=ja
   - いまのデータ: 登録なし
   - 選択肢: (1) 登録しない（考古資料として扱う） (2) 刀剣の展示として登録する（出品リストのページを巡回先に足す必要がある）
2. **［徳川美術館］「名刀のいろは」の主な展示作品と刀の結び付け** — 本文に作品ごとの展示期間・展示替えの記載がなく、会期まで4か月あるため、すべて結び付けていない。
   - 「重要文化財 刀 金象嵌銘 正宗磨上 本阿弥(花押) 名物 池田正宗」→ `ikeda-masamune`（号・種別・銘・指定が一致。§9.1 の A と C は満たす）
   - 「国宝 太刀 銘 来孫太郎作 (花押)正応五年壬辰八月十三日□」→ `rai-magotaro-tachi-1` は銘が「来孫太郎作／（花押）正応五□辰八月十三日以下不明」で、表記が食い違う（C を満たさない）
   - 「国宝 太刀 銘 正恒」→ `masatsune-tachi-1`（国宝・徳川美術館）の可能性があるが、行に所蔵者がない
   - 「国宝 短刀 無銘 正宗 名物 庖丁正宗」→ 庖丁正宗は所蔵者の違う複数の刀があり、行に所蔵者がない（§9.2）
   - 選択肢: (1) 出品リストが公開されるまで結び付けない (2) `ikeda-masamune` だけ、会期全体の展示として結び付ける
3. **［備前長船刀剣博物館］古備前展の31口の刀匠（`smith_id`）** — 銘だけの行（吉包、景光、長義、勝光、祐定、正恒、包平、友成、長光など）で、同名・代違いの刀工がいるものもあるため、刀匠にも結び付けていない。ビルドの検証で「出品リスト32件のうち31件が、刀剣にも刀匠にもリンクしていません」の警告が1件増えた（徳川の7口でも同じ警告が1件）。
   - 選択肢: (1) このまま (2) 登録済みの刀匠と名前が一致し、代違いのいない刀匠だけ結び付ける（別の PR）
4. **［備前長船刀剣博物館］`nobufusa-tachi-2` の時代・法量** — 展示品一覧に「32 太刀 銘 信房作 62.3 1.8 平安時代末期（12世紀） 当館蔵」とあり、刀のデータに時代・刃長・反りを足せる。このPRでは刀のデータ（`data/swords.json`）は変えていない。
   - 選択肢: (1) 足す（別の PR） (2) 足さない
5. **［熱田神宮］robots.txt が HTTP 503 で見送り（11/2 から7回連続）** — **2026-10-07 以降は確認できていない**。登録済みの8件（開催中の「北陸道と山陰道」12/24 まで を含む。トップの「会期終了が近い展覧会」に出ている）。データは変えていない。GitHub Actions（国外のサーバー）からの接続が拒まれている可能性がある（§8.3）。
   - 選択肢: (1) このまま (2) 国内から手動で巡回する (3) 熱田神宮の展覧会に「要確認」を付ける（`unverified` に下げる）
6. **［静嘉堂文庫美術館］robots.txt を取得できず見送り（10/26 から）** — **2026-10-07 以降は確認できていない**。展覧会の登録はないため、データへの影響はない。
7. **［佐野美術館］12/14 は robots.txt を取得できず見送り** — 12/7 の巡回では取得できていた（PR #25）。開催中・開催予定の展覧会の登録はないため、データへの影響はない。翌週も続くかを見る。
8. **本文が変わらなかった館の最終確認日** — 刀剣博物館・福岡市博物館・ふくやま美術館などは、ページは取得できている（11/23 の見送りを除く）が本文が変わらないため、`verified_at` が 11/16 のまま（ビルドで「最終確認日が14日より前」の警告）。本文が変わらない週も `verified_at` を巡回日に進めるかどうか。
   - 選択肢: (1) 進める（手順書に書き足す） (2) 本文に変化があったときだけ進める（いまのまま）

<!-- crawl:report:auto:start -->

## 自動生成の要約（npm run crawl:report）

### 巡回の結果（2026-12-14）

新規 1 / 変化あり 15 / 変化なし 23 / 失敗 0 / 見送り 9

| 館 | URL | 結果 |
|---|---|---|
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=hall&hid=12&lang=ja | changed（+38行 / −191行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja | changed（+3行 / −5行） |
| tnm | https://www.tnm.jp/modules/r_exhibition/index.php?controller=change&lang=ja | changed（+54行 / −8行） |
| tnm | https://www.tnm.jp/data/schedule.json | changed（+3行 / −2行） |
| tnm | https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja | changed（+2行 / −4行） |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/111308.html | changed（+4行 / −4行） |
| bizen-osafune-token-museum | https://www.city.setouchi.lg.jp/site/token/1315.html | changed（+282行 / −11行） |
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
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/exhibitions/ | changed（+7行 / −13行） |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/wp-content/uploads/2025/09/list_of_works_on_display.pdf | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/news/%E3%81%A8%E3%81%8F%E3%81%B3%E3%81%A8%E3%81%95%E3%81%AE%E3%81%B3%E3%80%80%E6%9D%A5%E6%98%A5%E9%96%8B%E5%82%AC/ | changed（+6行 / −5行） |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/visitor-information/ | unchanged |
| tokugawa-art-museum | https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/ | new（+144行 / −0行） |
| sano-art-museum | https://sanobi.or.jp/exhibition/ | skipped（robots.txt で禁止されています） |
| sano-art-museum | https://sanobi.or.jp/exhibition/upcoming/ | skipped（robots.txt で禁止されています） |
| sano-art-museum | https://sanobi.or.jp/exhibition/?y=2026 | skipped（robots.txt で禁止されています） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/exhibition/ | changed（+51行 / −56行） |
| ishikawa-prefectural-museum-of-art | https://www.ishibi.pref.ishikawa.jp/access/ | unchanged |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/exhibitions/ | changed（+7行 / −9行） |
| kyoto-national-museum | https://www.kyohaku.go.jp/jp/visit/access/ | changed（+2行 / −0行） |
| hayashibara-museum-of-art | https://www.hayashibara-museumofart.jp/list/exhibition/ | changed（+6行 / −0行） |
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
| kyushu-national-museum | https://www.kyuhaku.jp/exhibition/exhibition_schedule.html | changed（+2行 / −0行） |
| kyushu-national-museum | https://www.kyuhaku.jp/visit/visit_top.html | unchanged |
| chido-museum | https://www.chido.jp/exhibition/ | changed（+6行 / −39行） |

### data/exhibitions.json

追加 0件 / 変更 3件 / 削除 0件

#### 変更

- **2026-tnm-honkan-13-1027** 東博コレクション展 刀剣
  - `end_date`: 2027-01-24 → 2026-12-13
  - `periods`: 1件 → 0件
  - `exhibits`: 16件 → 16件（内容を変更）
  - `verified_at`: 2026-11-16 → 2026-12-14
  - 根拠の引用:
    - 「刀剣 作品リスト 刀剣 国宝 刀（名物 観世正宗）（部分） 相州正宗 鎌倉時代・14世紀 本館 3室 2026年10月27日（火） ～ 2026年12月13日（日）」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「平安時代から江戸時代制作された16口を展示します。」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「name: 刀（名物 観世正宗） info: 相州正宗 鎌倉時代・14世紀 season_spring: 0 season_summer: 0 season_autumn: 1 season_winter: 1 date_start: 2026/10/27 date_end: 2026/12/13 room: 本館3室」 — https://www.tnm.jp/data/schedule.json
    - 「2026年12月14日(月)～2027年4月25日(日)まで、本館2～3室は展示環境整備のため閉室します。」 — https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja
    - 「東博コレクション展（平常展）観覧料 一般 1,000円」 — https://www.tnm.jp/modules/r_free_page/index.php?id=113&lang=ja
    - 「重文 短刀 1口 相州国光 鎌倉時代・13世紀 渡邊誠一郎氏寄贈 F-20113」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「国宝 刀（名物 観世正宗） 1口 相州正宗 鎌倉時代・14世紀 F-19916」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重文 短刀 1口 青江次直 南北朝時代・延文3年(1358) 渡邊誠一郎氏寄贈 F-20114-1」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重美 太刀 1口 豊後友行 西条松平家伝来 南北朝時代・正平年間(1346～70) 藤澤昌三氏寄贈 F-20276」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重美 太刀 1口 伯耆安綱 平安時代・12世紀 F-19994」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重文 太刀 1口 豊後行平 平安～鎌倉時代・12～13世紀 F-19974-1」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「太刀 1口 山城了戒 鎌倉時代・13～14世紀 F-15」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重文 太刀 1口 手掻包永 鎌倉時代・13世紀 個人蔵」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重文 太刀 1口 長船光忠 鎌倉時代・13世紀 F-19968」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「太刀 1口 長船元重 南北朝時代・観応4年(1355) F-169」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「刀 1口 伝筑州左 南北朝時代・14世紀 F-320-1」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「重文 太刀 1口 長船則光 室町時代・長禄3年(1459) F-20269」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「刀 1口 関兼元 室町時代・16世紀 川田龍吉氏寄贈 F-17073」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「脇指 1口 相州綱広 安土桃山時代・元亀4年(1573) F-15824」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「刀 1口 堀川国広 安土桃山時代・17世紀 F-17299」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
    - 「刀 1口 運寿是一 江戸時代・嘉永6年(1853) F-283」 — https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=8467&lang=ja
- **2026-bizen-osafune-ko-bizen** 冬季特別展「古備前―刀剣王国の黎明―」
  - `exhibits`: 1件 → 32件
  - `verified_at`: 2026-11-16 → 2026-12-14
  - 根拠の引用:
    - 「令和8年12月5日（土曜日）～令和9年2月14日（日曜日） 冬季特別展「古備前―刀剣王国の黎明―」」 — https://www.city.setouchi.lg.jp/site/token/111308.html
    - 「料金 一般：1200円（1000円）、高大生：800円、中学生以下：無料 ※（ ）内は20名以上の団体料金 ※65歳以上の方：1000円（必須：年齢の分かる証明書提示） ※高大生は学生証提示必須 ※障がい者手帳提示の方と付添者1名：無料 開催場所 備前長船刀剣博物館 1・2階展示室 テーマ展「華やぐ刀剣」 — https://www.city.setouchi.lg.jp/site/token/111308.html
    - 「本展は貴重な作品の受贈を記念し、ご寄贈いただいた「重要文化財 太刀 銘 信房作」をはじめ、古備前に連なる刀剣の数々を展示いたします。」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「国宝「太刀 銘 信房作」（致道博物館蔵）の展示はございません。」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「期間 令和8年12月5日（土曜日）～ 令和9年2月14日（日曜日）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「1 太刀 銘 吉包 70.8 2.2 平安時代末期（12世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「2 太刀 銘 備前国長船住藤原俊光造／昭和三十年十一月吉祥日 68.5 2.1 昭和30年（1955年） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「3 小太刀 銘 吉房 55.0 1.4 鎌倉時代中期（13世紀） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「4 刀 無銘 （吉岡一文字） 68.6 1.8 鎌倉時代末期（14世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「5 太刀 銘 備前国長船住左近（以下切れ） 68.0 2.2 鎌倉時代中期（13世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「6 刀 折返銘 景光 67.2 2.1 鎌倉時代末期（14世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「7 短刀 銘 備州長船住長義／応安五年十二月日 24.1 0.1 南北朝時代（1372年） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「8 刀 無銘 （真守） 69.0 2.0 南北朝時代（14世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「9 太刀 銘 国宗 65.9 1.7 鎌倉時代中期（13世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「10 刀 銘 備前国吉井住清則／寛正三年二月日 64.2 1.5 室町時代中期（1462年） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「11 脇指 銘 備州長船盛景 34.0 0.7 南北朝時代（14世紀） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「12 小太刀 銘 雲生 54.6 1.6 鎌倉時代末期（13世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「13 短刀 銘 備州住長船勝光 長享二年九月日／於御陣作之 23.4 なし 室町時代後期（1488年） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「14 刀 銘 横山上野大掾藤原祐定／備州長船住人 69.3 1.0 江戸時代中期（17世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「15 刀 銘 崇神天皇於神前鍛之 慶応二丙寅四月日 ／備陽長船鍛冶正統 横山俊左衛門尉祐包 友成五十八代孫 76.4 1.8 江戸時代末期（1866年） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「16 太刀 銘 正恒 76.4 1.8 平安時代後期（12世紀） 岡山県立博物館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「17 太刀 無銘 （包平） 75.1 2.0 平安時代後期（12世紀） 林原美術館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「18 太刀 銘 近房 68.7 1.8 平安時代末期～鎌倉時代初期 （12世紀） 岡山県立博物館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「19 太刀 銘 真（以下切れ） 71.3 2.2 鎌倉時代初期（13世紀） 名古屋刀剣博物館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「20 太刀 銘 正恒 77.7 2.8 平安時代末期（12世紀） 個人蔵（林原美術館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「21 刀 無銘 （利恒） 80.0 2.9 鎌倉時代初期（13世紀） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「22 太刀 銘 正恒 71.6 1.8 平安時代末期（12世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「23 太刀 朱銘 友成 74.9 2.6 平安時代末期（12世紀） 名古屋刀剣博物館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「24 太刀 銘 貞光 78.8 2.5 平安時代末期（12世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「25 太刀 銘 秀近 69.5 2.0 鎌倉時代初期（13世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「26 脇指 無銘 （助真） 56.5 1.3 鎌倉時代中期（13世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「27 脇指 無銘 （長光） 53.2 1.4 鎌倉時代中期（13世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「28 太刀 銘 信房 68.0 2.2 鎌倉時代前期（13世紀） 林原美術館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「29 太刀 銘 行秀 68.9 3.0 鎌倉時代初期（13世紀） 個人蔵（林原美術館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「30 脇指 銘 則重 33.5 内反り 鎌倉時代初期（13世紀） 個人蔵（当館寄託）」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「31 刀 折返銘 正恒 （附）金梨子地五七桐紋散金蒔絵鞘糸巻太刀拵 69.7 2.1 平安時代末期～鎌倉時代初期 （12～13世紀） 個人蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
    - 「32 太刀 銘 信房作 62.3 1.8 平安時代末期（12世紀） 当館蔵」 — https://www.city.setouchi.lg.jp/site/token/1315.html
- **2027-tokugawa-art-museum-meito-no-iroha** とくびとさのび 名刀のいろは
  - `title`: とくび と さのび 名刀のいろは → とくびとさのび 名刀のいろは
  - `official_url`: https://www.tokugawa-art-museum.jp/news/%E3%81%A8%E3%81%8F%E3%81%B3%E3%81%A8%E3%… → https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81…
  - `exhibits`: 0件 → 7件
  - `verified_at`: 2026-11-16 → 2026-12-15
  - `admission`: （なし） → 一般 2,000円
  - 根拠の引用:
    - 「特別展 とくびとさのび 名刀のいろは 2027.04.17 (土)2027.06.13 (日)」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「特別展 とくびとさのび 名刀のいろは 2027.04.17 (土)2027.06.13 (日)」 — https://www.tokugawa-art-museum.jp/exhibitions/
    - 「入館料 Admission Fee 個人 一般 2,000 円」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「国宝 太刀 銘 正恒 平安時代 12世紀」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「国宝 太刀 銘 来孫太郎作 (花押)正応五年壬辰八月十三日□ 鎌倉時代 正応5年（1292）」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「国宝 短刀 無銘 正宗 名物 庖丁正宗 鎌倉時代 14世紀」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「重要文化財 太刀 銘 真守造 平安～鎌倉時代 12～13世紀 高松松平家歴史資料（香川県立ミュージアム保管）」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「重要文化財 刀 無銘 正宗 名物 石田正宗 鎌倉時代 14世紀 東京国立博物館蔵」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「重要文化財 刀 金象嵌銘 正宗磨上 本阿弥(花押) 名物 池田正宗 鎌倉時代 14世紀」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/
    - 「剣 銘 二十五代二十六代兼房 天鉄刀Ⅲ空宙博 令和2年（2020） 岐阜かかみがはら航空宇宙博物館蔵」 — https://www.tokugawa-art-museum.jp/exhibitions/%e5%90%8d%e5%88%80%e3%81%ae%e3%81%84%e3%82%8d%e3%81%af/

### data/venues.json

追加 0件 / 変更 1件 / 削除 0件

#### 変更

- **chido-museum** 
  - 根拠の引用:
    - 「主 催：公益財団法人致道博物館 (山形県鶴岡市家中新町10-18 ℡.0235-22-1199)」 — https://www.chido.jp/exhibition/

### data/smiths.json

追加 0件 / 変更 0件 / 削除 0件

### data/swords.json

追加 0件 / 変更 0件 / 削除 0件

<!-- crawl:report:auto:end -->
