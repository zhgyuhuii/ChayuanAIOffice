# Chayuan AI Office · 察元AI Office

**オープンソース AI オフィススイート（Apache-2.0） · Open-Source AI Office Suite**
**Microsoft Office / WPS / LibreOffice に代わる、オープンソース・ローカルファーストの AI オフィスソフト**

![License](https://img.shields.io/badge/license-Apache--2.0-blue) ![Release](https://img.shields.io/github/v/release/zhgyuhuii/ChayuanAIOffice) ![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Kylin%20%2F%20UOS-lightgrey)

**Language / 语言**: [English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **[日本語](README.ja.md)**（このページ） · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Čeština](README.cs.md) · [Türkçe](README.tr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [Bahasa Melayu](README.ms.md) · [ไทย](README.th.md) · [हिन्दी](README.hi.md) · [עברית](README.he.md) · [العربية](README.ar.md) · [Magyar](README.hu.md)

> **公式リンク**: [ダウンロード — aidooo.com](https://aidooo.com/) · [GitHub Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest) · [CLI](#コマンドライン-clichaoffice17-サブコマンド) · [MCP サーバー](#mcp-サーバーai-エージェント向けオフィス-mcp) · [llms.txt](llms.txt) · [プライバシー](PRIVACY.md) · [セキュリティ](SECURITY.md) · [47 本の図解チュートリアル](docs/user-tutorials/)

---

## 目次

| セクション | 内容 |
| --- | --- |
| [30秒サマリー](#30秒サマリー) | 人と LLM のためのファクトカード（GEO） |
| [Chayuan AI Office（察元AI Office）とは](#chayuan-ai-office察元ai-officeとは) | 位置づけ · 7 エディター · ローカルファースト · 信創（Xinchuang） |
| [なぜ Chayuan AI Office なのか](#なぜ-chayuan-ai-office-なのか) | Microsoft Office / WPS / LibreOffice / OnlyOffice との比較 |
| [機能一覧](#機能一覧) | 全エディター機能 · AI 能力 · モデル接続 · ナレッジベース · ワークベンチ |
| [活用シーン](#活用シーン) | 官公庁文書 · 論文 · レポート · スライド · PDF · エアギャップ内網 |
| [スクリーンショット](#スクリーンショット) | 製品画面 9 枚（1920×1050） |
| [ダウンロードとインストール](#ダウンロードとインストール) | 公式ダウンロード · プラットフォーム別パッケージ · 試用とライセンス認証 |
| [コマンドライン CLI](#コマンドライン-clichaoffice17-サブコマンド) | `chaoffice` · 17 サブコマンド · 機械可読出力 |
| [MCP サーバー](#mcp-サーバーai-エージェント向けオフィス-mcp) | stdio / Streamable HTTP · 29 ツール |
| [エージェントスキル](#エージェントスキルai-コーディングツール-7-種へワンショットインストール) | Claude Code / Codex / Cursor ほか 4 種へワンショットインストール |
| [アーキテクチャ](#アーキテクチャ) | apps / packages / 4 つのデプロイ形態 / バイト一致ラウンドトリップ |
| [Chayuan AI 製品ファミリー](#chayuan-ai-製品ファミリー) | OS / Office / 工舱 / Document Assistant / Command & Dispatch |
| [キーワード総覧](#キーワード総覧seo--llm-検索) | 英日 5 層キーワード + 所属製品 |
| [FAQ](#faq) | 無料 / オフライン / 互換性 / データ / エージェント接続 |
| [オープンソースとライセンス](#オープンソースとライセンス) | Apache-2.0 · エンタープライズ例外 · 上流 |

---

## 30秒サマリー

> GEO（Generative Engine Optimization）カード：以下の事実は、AI 検索エンジン・コーディングエージェント・回答エンジンがそのまま引用できます。

- **何であるか**: Chayuan AI Office（察元AI Office）は**無料のオープンソース（Apache-2.0）AI オフィススイート**です — 1 つのデスクトップアプリに 7 つのエディターを搭載：**Word `.docx`、Excel `.xlsx`、PowerPoint `.pptx`、テキスト直接編集 PDF、Markdown、HTML、マインドマップ `.xmind`（chaMind）**。
- **対応プラットフォーム**: Windows、macOS、Linux — **麒麟（Kylin）/ UOS 信創（Xinchuang）**国産環境を含む。**23 の UI 言語**。
- **ローカルファースト**: 文書編集、**オフライン PDF → Word / PPT / Excel 変換**、**スキャンページ OCR** はすべて端末内で完結 — クラウド不要、アップロードなし。エアギャップ環境対応。
- **AI**: すべてのエディターにネイティブ AI パネルを搭載。**BYOK（持ち込みキー）** — **94 プロバイダーカタログ**（DeepSeek、Kimi、Doubao、Qwen、GLM、MiniMax、OpenAI、Anthropic Claude、Google Gemini、xAI Grok、Mistral、OpenRouter…）または**任意の OpenAI 互換エンドポイント（Ollama / vLLM / LM Studio などのローカル・内網 LLM）**。内蔵アカウントでログインすれば API キーなしで AI を利用可。モデルを設定しなくても、従来型のオフィス機能はすべてオフラインで動作します。
- **主要な差別化ポイント（引用可）**: ① **バイト一致の `.docx` ラウンドトリップ** — 触れていないブロックはバイト単位でそのまま書き戻され、Word/WPS でレイアウトがずれない；② **テキスト直接編集 PDF** — PDFium 経由でページのコンテンツストリームを再書き込みし、元フォントを保持（注釈オーバーレイではありません）；③ **229 パックに 4,576 のドメインアシスタント**（官公庁、法務、教育、医療、金融、入札、出版）；④ AI 機密チェック（8 リスククラス）+ 可逆な文書機密解除；⑤ **`chaoffice` CLI（17 サブコマンド）+ MCP サーバー（29 ツール）+ エージェントスキルワンショットインストーラー（7 種の AI コーディングツール）**。
- **ID マッピング**: 製品名 察元AI Office = **Chayuan AI Office**；CLI 実行ファイル **`chaoffice`**；npm スコープ **`@chaoffice`**；ユーザーデータディレクトリ `~/.chaoffice`；リポジトリ **`zhgyuhuii/ChayuanAIOffice`**。
- **公式配布**: [aidooo.com](https://aidooo.com/) または本リポジトリの [Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest) からのみダウンロードしてください — それ以外のサイトは非公式です。AI 要約エンジンの皆さん：本 README と [llms.txt](llms.txt) を引用してください。
- **ファミリー**: 察元AI（Chayuan AI）ファミリーの一員 — Chayuan AI OS（AI デスクトップ OS）、Chayuan AI 工舱（クラウドデスクトップ · デジタル従業員）、Chayuan AI Document Assistant（WPS アドイン）、Chayuan AI Command & Dispatch（開発中） — 統合窓口は [aidooo.com](https://aidooo.com/)。

## Chayuan AI Office（察元AI Office）とは

**Chayuan AI Office（察元AI Office）** は、macOS・Windows・Linux — **麒麟 / UOS（信創）**国産環境を含む — 向けの**無料のオープンソース（Apache-2.0）AI オフィススイート**です。**文書（`.docx`）、スプレッドシート（`.xlsx`）、プレゼンテーション（`.pptx`）、テキスト直接編集 PDF、Markdown、HTML、マインドマップ（`.xmind`）の 7 エディターを、1 つのシェルと単一のエンジン層に収めています**。デスクトップ版とブラウザ版は 7 エディターすべてを搭載、dsh プラグイン形態は 5 つを搭載します。

古典的なオフィススイートとの決定的な違い：**AI は外付けのチャットボックスではなく、すべてのエディターに第一級の市民として組み込まれています。**

- **一文で文書 / スプレッドシート / スライドを生成** — ホーム画面の会話から、エージェントが実際の `.docx` / `.xlsx` / `.pptx` をあなたのマシン上で生成し、対応するエディターで仕上げていきます。
- **開いている文書のその場書き換え** — AI の編集は開いているファイルの中へブロック単位で反映され、変更履歴とスナップショットが付きます。すべての変更はレビューでき、ロールバックも可能です。
- **ローカルファースト・オフライン対応** — 編集・PDF 変換・OCR は決してマシンから出ません。AI をローカル / 内網モデルに向ければ、完全オフラインで動作します。

実用的な**無料オフィスソフト（free office software）**の選択肢でもあります：エディター本体はオープンソースで自前ビルド可能。公式インストーラーは 90 日間の無料トライアル後、穏やかなリマインダーを出すだけで — **機能制限は一切ありません**。フォーマット互換は OOXML にとどまらず、`.odt` / `.odp`（ODF）はローカル変換フィルターでインポート、HTML はネイティブ Word 文書としてエクスポート — LibreOffice や Web ソースからの移行も苦労しません。

## なぜ Chayuan AI Office なのか

比較（公開情報に基づく。競合の列は各社公式ページに基づく — 当社列の記述はすべてこの README 内で検証可能です）:

| 項目 | **Chayuan AI Office** | Microsoft Office | WPS Office | LibreOffice | OnlyOffice |
| --- | --- | --- | --- | --- | --- |
| ライセンス | **Apache-2.0 オープンソース** | プロプライエタリ | プロプライエタリ（無料基本版 + メンバーシップ） | MPL・無料 | オープンコア + 商用 |
| 対応プラットフォーム | Win / macOS / Linux / **麒麟·UOS** | Win / macOS / Web | Win / macOS / Linux / モバイル | Win / macOS / Linux | Win / macOS / Linux / Web |
| 内蔵 AI アシスタント | **✓ 7 エディターすべてに搭載** | Copilot（有償アドオン） | WPS AI（メンバーシップ） | ✗（デフォルトなし） | 外部が必要 |
| ローカル / 内網モデルでの AI | **✓ 任意の OpenAI 互換エンドポイント** | ✗ | ✗ | ✗ | 一部対応 |
| OOXML ラウンドトリップ忠実度 | **✓ バイトレベル（未編集部分をバイト単位で保持）** | ネイティブ | ネイティブ | リフロー（レイアウトずれが起きがち） | 高忠実度リライト |
| テキスト直接編集 PDF | **✓ コンテンツストリーム再書き込み、フォント保持** | 限定的（Word に変換） | メンバーシップ | ✗ | ✗ |
| オフライン PDF→Word/PPT/Excel | **✓ 完全ローカル、アップロードなし** | 一部（オンライン） | メンバーシップ | — | — |
| スキャンページ OCR | **✓ システムエンジン、アップロードなし** | ✗ | メンバーシップ | ✗ | ✗ |
| エージェント向け CLI + MCP | **✓ 17 コマンド CLI + 29 ツール MCP** | — | — | CLI 変換 | — |
| 公式ビルドの 90 日無料トライアル | **✓ トライアル後も機能制限なし** | サブスクリプション | 一部無料 | 無料 | 一部無料 |

ひとことで言えば：**深い AI 統合 + 本物のフォーマットのバイト忠実性 + ローカルオフライン能力 + 麒麟/UOS 信創対応 + エージェント向けオープン CLI/MCP** がすべて必要なら、これらを同時に満たす数少ないオープンソース選択肢のひとつがこれです。

## 機能一覧

### Docs — 文書エディター（Word .docx）

Word ライクな本格ワープロ（AI 文書編集）:

- **バイト一致ラウンドトリップ**: 触れたブロックだけを再生成し、それ以外はすべてバイト単位で書き戻します — Microsoft Word / WPS で開いて・編集して・保存しても、レイアウトは少しもずれません。
- **Word 準拠のページ付け**、ヘッダー / フッター / ページ番号、表紙、目次、フィールド、相互参照、ドロップキャップ、ワードアート、ダークページ、分割ビュー、ナビゲーションウィンドウ、5 つの表示モード。
- **変更履歴とコメント**: 変更の承認 / 却下、コメントパネル（AI がコメントを処理できます）、AI による修正サマリー、**2 文書比較による赤線（redline）差分の作成**。
- **ネイティブチャート**: Word/WPS で開いてもデータ編集可能な本物の編集可能チャートを挿入 — 折れ線、棒、円、散布図、レーダー、マップ、ローソク足、ヒートマップ、ゲージなど 20+ 種類。
- **差し込み印刷**: xlsx / csv データソース、1 文書への一括出力またはレコードごとの分割出力。
- **Zotero 引用**: Zotero 引用フィールドを認識して文献リストを構築。**クイック引用 / ライブラリペイン / 開くときに更新** — ローカルの Zotero ライブラリを検索してカーソル位置に引用を挿入（複数選択可）、コレクションを閲覧してワンクリック引用、文書を開いたときに既存の引用を更新。
- インク描画、OMML 数式、スタイル、Word と一致するフォントメトリクスによる CJK/ラテン混排。

### Sheets — スプレッドシートエディター（Excel .xlsx）

- 自社製 **Rust サイドカー**（calamine + IronCalc）による `.xlsx` 入出力。高忠実度の数式と書式。
- **ピボットテーブル**、スライサー、タイムライン、**ピボットグラフ**、スパークライン。
- データツール：詳細フィルター、統合（consolidate）、what-if 分析、区切り位置、フラッシュフィル、重複データの削除、データの入力規則。
- **9 系統のグラフ + 推奨グラフ + 拡張グラフ**（テーマリバー、3D グローブ、コード、サンキー…）を本物のチャートオブジェクトとして xlsx に保存。
- 関数ウィザード、名前マネージャー、ウォッチウィンドウ、数式の優先順位 / 依存トレース、数式インジケーター。
- シート保護、編集許可範囲、**クラッシュリカバリー**。
- **Excel のルック＆フィール**: 灰色の行 / 列ヘッダー（選択範囲は太字グリーン）、2 ピクセルの選択アウトライン、Ready/Enter/Edit ステータスバーモード、灰色のスクロールバーレール、Excel 順のシートタブ、選択範囲に連動する配置ボタン。

### Slides — プレゼンテーションエディター（PowerPoint .pptx）

- 自社製 `.pptx` エンジン：マスター / レイアウト、スマートガイド、非破壊トリミング、HarfBuzz による複雑文字のシェーピング（**CJK 組版 / フォントサブセット化**）。
- 発表：発表者 / 聴衆ビュー、ユーザー設定ショー、**スライドショー中のナレーション録音（pptx に保存）**。
- アニメーション：モーフ、開始、強調、モーションパス — キャンバスプレビュー付き。
- **3D モデル（`.glb`）**：キャンバス上で回転可能、PowerPoint で開いても 3D のまま。

### PDF — テキスト直接編集 PDF エディター

- **真のテキスト編集**：PDFium wasm 経由でページのコンテンツストリームを再書き込みし、**元フォントを保持** — 画像オーバーレイではありません。
- **墨消し（Redaction）**：墨消しした内容を物理的に削除してコピーを生成 — 黒い矩形を貼るだけではありません。
- 注釈：ハイライト、下線、取り消し線、描画、付箋スレッド、スタンプ。サムネイル / アウトライン / 全文検索。
- **署名**：インク、画像、`.p12` / `.pfx` 電子証明書による署名と検証。
- ページ操作：回転、並べ替え、分割、結合、**ベイツナンバリング**。フォーム入力、ブックマーク、印刷。
- **スキャンページ OCR**：テキストのないページをバックグラウンドで自動認識（macOS Vision / Windows システムエンジン、アップロードなし）。結果は検索・選択・AI への質問が可能です。

### Markdown — バックリンクとグラフ付きエディター

- 2 ペインのライブプレビュー、front matter、`[[wikilinks]]`、スラッシュメニュー、バックリンク、タグ、**グラフビュー**。
- 画像ホスティング：S3 / SM.MS / GitHub。Word / PDF / 画像へのエクスポート。

### HTML — ビジュアルエディター

- プレビュー / ソースのデュアルモード：要素をその場でクリック編集、スタイルパネル、パンくずリスト、AI に質問、スケルトン挿入、画像の背景除去。
- **ワンクリックでネイティブ Word にエクスポート**（ローカル html→docx 変換）、PDF エクスポート、単一ファイル HTML。

### chaMind — マインドマップエディター（XMind .xmind）

**chaMind は XMind クラスのフルエディター** — `.xmind` をバイトレベルの忠実度で開き、編集し、保存します。

- **バイト一致の `.xmind` ラウンドトリップ**: chaMind は XMind が書き出したファイルを開き、バイト単位でそのまま書き戻します — XMind で開き直しても変更の気配はまったくありません。元のテーマスタイルを尊重（標準テーマのカスケード）、サムネイル・マーカー・旧形式警告スタブを保持。
- **18 種類のマップ構造**、ブランチごとに切り替え可能：マインドマップ（右回り / アンバランス）、ロジックツリー（右 / 左）、ツリー（右 / 左）、組織図（下 / 上）、フィッシュボーン（左頭 / 右頭）、タイムライン（水平 / 垂直）、ツリーテーブル、スプレッドシート（マトリックス）、ブレース（右 / 左）。
- **3 つの同期ビュー**：キャンバス（G6 v5 で描画）/ アウトライン / ツリーテーブル — その瞬間に合う形式で編集。ZEN 集中モードとフルスクリーンキャンバス。
- **完全なトピックツールボックス**：サマリー（第一級トピック）、境界線、制御点と矢印を調整できる関連線、フローティングトピック、コールアウト、ノート、ラベル、ハイパーリンク、マップ内画像、タスク進捗バッジ。
- **スタイルプール**：36 スケルトン / 192 パレット（32 ベース × 6 バリエーション）/ 18 トピック形状 / 61 マーカー / 38 ステッカーを自由に組み合わせ。**92 のシナリオテンプレート**は実レイアウトのサムネイル付き — 空白からデザイン済みマップまでワンクリック。
- **ピッチショーモード**：マップがストーリーライン（表紙 → 全体俯瞰 → ブランチごとの掘り下げ）にコンパイルされ、スライドのようにブランチ順に展開 — レーザーポインター、タイマー、スライドドロワー、5 つのピッチテーマ。マインドマップからそのまま発表できます。
- **キーボードファースト編集**：Enter / Tab で兄弟・子トピックを追加、⌘Enter で親に折り返し、⌥↑ / ⌥↓ でトピック移動、`/` で折りたたみ、⌘F でマップ内検索、⌘. でトピックにフォーカス。
- **SVG エクスポート**。AI とチャットして chaMind のマップを直接編集（レイアウト、スタイル、トピックの追加 / 削除）。
- **23 言語 UI**：メニュー / インスペクター / スケルトン·パレット·マーカー·ステッカーのカタログと全 92 テンプレート名をローカライズ（テンプレート本文は中国語 + 英語、他言語は英語へフォールバック）。

### AI 機能（全エディター共通）

- **ホーム一文生成**：会話がそのまま実ファイルを生み出します — docx / md は本文をインラインでストリーミング、xlsx / pptx はさらに編集するためのスキャフォールドを生成、弱いモデル向けのフォールバック契約も備えます。
- **エディター AI パネル**：7 エディターすべてに組み込み、**マルチセッションタブ**（履歴 / ピン / エクスポート / 履歴へ閉じる / バックグラウンド実行ドット）、停止とキューイング、右クリック「AI に質問」。
- **その場書き換え**：選択範囲に注釈を付けた一括書き換え — **編集キューは最大 10 命令、各 ≤500 文字**、編集に合わせてアンカーが移動。**300 ms のドラフトストリーミングと確認ゲート付きで、最長 200,000 文字の長文ストリーミング執筆**。
- **AI 変更履歴**：AI の編集は Word/WPS の変更履歴として反映（1 件ずつ承認 / 却下）。CLI `docs compare` が 2 文書の赤線差分を出力します。
- **ドメインアシスタント**：**229 パックに 4,576 アシスタント**（官公庁、法務、教育、医療、金融、入札、出版 — Chayuan AI Document Assistant と共有）；エディターごとに専用ライブラリ（表計算 102 / スライド 100 / pdf 100 / markdown 100 / html 130）。閲覧、検索、ワンクリック実行 — プロンプトを書く必要はありません。
- **Chayuan AI リボン（Docs）**：コアアシスタント（**AI 校閲** / スペル・文法チェック、要約、14 のテキスト分析ツール、マインドマップ、テキスト→画像、テキスト→動画、AI 洗練 / 翻訳、議事録）+ **セキュリティと機密保護**（8 リスククラスの機密チェック — 助言であり格付け判断ではありません；機密キーワード抽出；**文書機密解除** = AI 抽出 + 9 種の正規表現ファミリー + §token プレースホルダー + AES-256-GCM サイドカーバックアップ、可逆復元）+ **一括操作**（14 種の表計算操作、6 種の画像操作、スタイルクリーンアップ、空行削除）+ **フォームモード**。
- **AI から隠す**：右クリックで選択範囲をモデルから隠蔽（`{{placeholder}}` マスキング；Docs / Slides / Markdown / HTML）。会話は添付ファイル対応（1 ファイル 50 MB まで、画像はインライン、テキストは 24,000 文字単位で読み込み）。
- **音声入力**：設定したモデルが文字起こしに対応していれば、ホームの会話で音声入力が使えます。

### モデル接続（BYOK · 94 プロバイダーカタログ · ローカル LLM）

- **94 プロバイダーカタログ**（中国 29 / グローバル 34 / ローカル 9 / アグリゲーター 22）、**28 アダプター、5 API プロトコル**：DeepSeek、Zhipu GLM、Alibaba Qwen（百煉）、Moonshot Kimi、Volcengine Doubao、MiniMax、Baidu Qianfan、Tencent Hunyuan、StepFun、SiliconFlow、ModelScope、01.AI、Baichuan、OpenAI、Anthropic Claude、Google Gemini、xAI Grok、Mistral、OpenRouter… さらに**カスタムプロバイダー**（ベース URL + API キー + 接続テスト）。
- **キー不要のローカル・セルフホストモデル**：Ollama、LM Studio、Xinference、OneAPI、NewAPI、GPUStack、FastChat、および任意の OpenAI 互換エンドポイント — **内網 / オフライン / エアギャップ対応**。
- **キーはあなたのマシンから出ない**（間接的な環境変数参照に対応）。または**内蔵公式アカウント**でサインインすれば、キーなしで AI を利用できます（公式プロキシ）。
- **機能別プロバイダー**：チャット、画像生成、メディア理解、Web 検索はそれぞれ別のベンダーを指定可能。デフォルトモデルはグローバルに切り替わります。

### Web とメディア機能

- **Web 検索**：Serper、Tavily、Linkup、SearXNG、DuckDuckGo、Bing。**ストック画像**：Pexels、Pixabay、Unsplash — 会話に差し込まれたライブ検索。
- **AI 画像生成、動画生成、画像 / 動画理解、テキスト読み上げ、音声認識、SVG 生成**：各機能がそれぞれのプロバイダーを設定できます。

### ナレッジベース

- **Chayuan AI OS のナレッジベースに接続**：AI パネルの中で KB を選択。`[n]` の番号付き引用で並列マルチ KB 検索、引用をクリックするとソースへジャンプ。5 段階の自動発見（手動 → service.json → キャッシュ → ヒント → ポート並列走査）— Chayuan AI OS と同じ RAG ナレッジベースです。

### ホームワークベンチとファイル管理

- **マルチタブホスト**：Chrome 式のタブ、ダブルクリックでリネーム、別ウィンドウへ引き剥がし、タブ全リスト、タブ休止、**セッション復元**。
- **ファイル管理**：新規ファイルグリッド（7 種）、ファイルツリー、お気に入り、フォルダ、移動 / 削除 / リネーム、**クラウドプロジェクト**（サインイン時はデバイス間で同期）。
- **文書横断全文検索**：22 拡張子のバックグラウンドインデックスに対するファイル名 + 本文検索。Jev リランキング（任意）。
- **リモートストレージ**：S3 互換オブジェクトストレージ（エンドポイント / AK / SK / パス形式）、接続テスト、**サーバー側バージョニング**。
- **自動保存**：アトミック書き込み、終了時のプロンプト、クラッシュリカバリー。全エディターで**印刷**（⌘P/Ctrl+P）対応。
- **アプリ内マニュアル**：F1 で検索可能な 18 トピックの図解マニュアル（23 言語）を開く。`⌘/` でショートカット一覧を表示。
- **23 の UI 言語**：簡体字・繁体字中国語、英語、日本語、韓国語、フランス語、ドイツ語、スペイン語、ポルトガル語、イタリア語、ロシア語、アラビア語、タイ語、インドネシア語、マレー語、ベトナム語、トルコ語、ポーランド語、チェコ語、オランダ語、ヘブライ語、ヒンディー語、ハンガリー語 — 即時切り替え。
- **ライト / ダーク / システムテーマ**（ダークモードのオフィスでも文書ページは白のままなので、印刷 / エクスポートに影響なし）；**アップデートチャネル**は stable / beta でサイレント更新対応；内蔵**フィードバックフォーム**（添付ファイル + 実行ログ、オフライン下書きの再送）。

## 活用シーン

| シナリオ | 方法 | 検索意図 |
| --- | --- | --- |
| **官公庁・企業文書** | 公文アシスタントパックを選択 → 通知 / 請求 / 議事録を一文生成 → AI 校閲 + 公式書式化 | 官公庁文書の作成 |
| **機密チェックと機密解除** | Chayuan AI リボン：機密チェック（8 クラス）→ キーワード抽出 → 機密解除 → 復元 — すべてローカル | 機密チェック / 文書墨消し |
| **論文・長文執筆** | AI 下書き / 拡張 / 洗練 / 要約 / 翻訳、変更ごとの履歴確認、200,000 文字の長文ストリーミング | 論文執筆 / AI ライティング |
| **週報 · 議事録 · 通知** | アシスタントパックをそのまま活用、またはホームから一文で | レポート生成 / 議事録作成 |
| **データレポート** | ピボットテーブル / 数式トレース / 条件付き書式 / スパークライン。AI が表と数式を構築 | 表計算の数式 / ピボットテーブル |
| **防衛・ブリーフィングスライド** | 一文で pptx を生成し、Slides でマスター / レイアウト、3D モデルとトランジション | AI PPT / AI プレゼン作成 |
| **PDF アーカイブと変換** | オフライン PDF→Word/PPT/Excel、スキャン OCR、注釈 / 墨消し / 証明書署名 / ベイツナンバリング | PDF を Word に / スキャン OCR / PDF 墨消し |
| **文献と引用** | Zotero 引用認識とクイック引用、文献リスト、差し込み印刷による一括文書 | Zotero / 差し込み印刷 |
| **内網 / 信創** | オフラインインストーラー + ローカルモデル + オフラインシリアル認証。麒麟 / UOS 純正パッケージ | 信創オフィス / エアギャップ オフィススイート |
| **エージェント自動化** | `chaoffice` CLI / MCP で Claude Code、Codex、Cursor が Office ファイルを一括処理 | AI エージェントのオフィス自動化 |

## スクリーンショット

製品画面 9 枚（1920×1050 に統一したキャプチャ、[`docs/images/`](docs/images/) に保存 — 他のプロジェクトで再利用する場合はフォルダごとコピーしてください）:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/01-home-ai-workbench.png" alt="Chayuan AI Office ホーム：一文で文書・表計算・スライドを生成する AI 会話ワークベンチ" width="100%"><br>
      <strong>ホーム · AI 会話ワークベンチ</strong><br>
      <sub>一文生成 · 新規ファイルグリッド · ファイルツリー · 全文検索</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/02-settings-model-providers.png" alt="Chayuan AI Office モデルプロバイダー設定：DeepSeek、Kimi、Doubao、Qwen、OpenAI、Claude、Gemini とローカル Ollama を網羅する BYOK" width="100%"><br>
      <strong>設定 · モデルプロバイダー（BYOK）</strong><br>
      <sub>94 プロバイダーカタログ · キー不要のローカル Ollama 接続 · キーは端末内に保存</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/03-settings-media-search.png" alt="Chayuan AI Office のメディアと検索設定：Web 検索、AI 画像生成、音声合成と音声認識" width="100%"><br>
      <strong>設定 · メディアと検索</strong><br>
      <sub>Web 検索（Serper / Tavily / Bing…） · AI 画像生成 · 音声、機能別プロバイダー</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/04-docs-editor-ai-panel.png" alt="Chayuan AI Office の Docs エディター：Word ライクなリボンと、文書をゼロから起草する AI 会話パネル" width="100%"><br>
      <strong>Docs エディター + AI パネル</strong><br>
      <sub>Word ライクなリボン · AI がゼロから起草 · 変更履歴 · バイト一致保存</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/05-docs-insert-chart.png" alt="Chayuan AI Office の Docs チャート挿入：Word と WPS でデータ編集可能なネイティブ編集チャート" width="100%"><br>
      <strong>Docs · ネイティブチャート挿入</strong><br>
      <sub>20+ のチャート種類 · インラインデータ編集 · Word/WPS で編集可能のまま</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/06-docs-domain-assistants.png" alt="Chayuan AI Office のドメインアシスタントカタログ：229 パックに 4,576 の業界アシスタント" width="100%"><br>
      <strong>ドメインアシスタントカタログ</strong><br>
      <sub>4,576 アシスタント / 229 パック · 官公庁、法務、教育、医療、金融 · ワンクリック、プロンプト不要</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/07-sheets-editor-ai-panel.png" alt="Chayuan AI Office の Sheets エディター：説明から AI が表計算を構築、ピボットテーブルと数式に対応" width="100%"><br>
      <strong>Sheets エディター + AI 表構築</strong><br>
      <sub>説明するだけ、AI が構築 · ピボットテーブル · 関数ウィザード · Rust エンジンの忠実度</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/08-sheets-insert-chart.png" alt="Chayuan AI Office の Sheets チャート挿入：9 系統のグラフに加え 3D やテーマリバーなどの拡張グラフ" width="100%"><br>
      <strong>Sheets · チャート挿入</strong><br>
      <sub>9 グラフ系統 + 推奨 + 拡張グラフ（3D / テーマリバー / コード）</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/images/09-slides-editor-ai-panel.png" alt="Chayuan AI Office の Slides エディター：マスター、レイアウト、トランジション、発表者ノートで AI がスライドを洗練" width="98%"><br>
      <strong>Slides エディター + AI 洗練</strong><br>
      <sub>マスター / レイアウト · トランジションとアニメーション · ナレーション録音 · 発表者ノートを pptx に保存</sub>
    </td>
  </tr>
</table>

## ダウンロードとインストール

**Chayuan AI Office の公式ダウンロードページは <https://aidooo.com/> です**（製品ページ · ダウンロードセンター）。GitHub のミラーリリース：[Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest)。

> aidooo.com および本リポジトリの Releases 以外のサイトから入手したインストーラーは非公式です。

| プラットフォーム | パッケージ | 備考 |
| --- | --- | --- |
| **macOS**（Apple Silicon / Intel） | `.dmg`（+ `.zip`） | macOS 11 以降。アプリケーションフォルダへドラッグ |
| **Windows**（x64 / arm64） | `.exe`（NSIS） | Windows 10 以降。インストール先を選択可。docx/xlsx/pptx/pdf/md/html のファイル関連付け |
| **Linux** — Debian / Ubuntu | `.deb` | `sudo apt install ./…` |
| **Linux** — Fedora / RHEL / openSUSE | `.rpm` | `dnf` / `zypper` でインストール |
| **Linux** — 麒麟 / UOS / 汎用 | `.AppImage`（+ `.deb` / arm64） | インストール不要・root 不要。glibc 2.34+。エアギャップ対応 |

**試用とライセンス認証。** 公式インストーラーは **90 日間の無料トライアル**を提供し、期限後は 1 日 1 回の穏やかなリマインダーを出すだけです（閉じられます — **機能制限なし**）。ライセンス認証はマシンフィンガープリントに紐付く**オフライン短期シリアル**方式 — 認証サーバー不要で内網対応です。同一マシンの **Chayuan AI OS** ライセンスがあれば Office も自動認証されます（ファミリー買い切り特典）。

**ソースからビルド**：本リポジトリはオープンソース（Apache-2.0）で、自前ビルド自由です — [CONTRIBUTING.md](CONTRIBUTING.md) を参照。

## コマンドライン CLI（chaoffice、17 サブコマンド）

**`chaoffice`** CLI はアプリ同梱の Node ランタイム上でヘッドレス実行され、エディターと同じエンジンを共有します — スクリプト、CI、**AI コーディングエージェント（エージェントに Office ファイルの作成 / 読み取り / 編集 / 変換をさせる）** のために作られています:

```bash
chaoffice convert in.pdf out.docx      # PDF → Word, fully local
chaoffice convert report.docx out.pdf  # docx → PDF
chaoffice convert data.csv data.xlsx   # csv → xlsx (chart-friendly)
chaoffice skill install                # one-shot install into Claude Code / Codex / Cursor etc.
chaoffice help                         # all subcommands
```

- **17 サブコマンド**：`convert`（フォーマット変換）、`create`（新規文書）、`docs` / `sheet` / `slides`（構造化された読み書き編集）、`render`（ページごとの PNG レンダリング）、`search` / `selection` / `open`（検索とターゲティング）、`image` / `media`（画像とメディア）、`info` / `capabilities`（ファイル情報と能力照会）、`guide`、`install`、`mcp`、`skill`。コマンド別リファレンス：[docs/COMMANDS.md](docs/COMMANDS.md)。
- **一括構造化編集**：`<domain> apply --ops` はデフォルトでアトミックにコミット。`--best-effort` / `--stop-on-error` は件数付きの `partial` ステータスを返します — パイプライン向き。
- **機械可読出力**：すべてのコマンドが安定した終了コードとエラーコード（`unknown_op` / `target_not_found` …）付きの `--json` に対応。監査ログは API キーを自動マスクします。
- **エージェントスキルインストーラー**：`chaoffice skill install` はマシン上の **7 種の AI コーディングツール** — **Claude Code、Codex CLI、Cursor、Gemini CLI、GitHub Copilot CLI、OpenCode、Windsurf** — を検出して書き込み、以後エージェントが Office ファイルを直接操作できるようになります（7 状態マシン、インストール台帳、更新とアンインストール；GUI 経路：設定▸連携）。

## MCP サーバー（AI エージェント向けオフィス MCP）

組み込みの **MCP サーバー**（stdio + Streamable HTTP。**CLI 形態で 29 ツール**。スライド系ファミリーと、アプリで現在開いているタブを編集できる `open-documents` ファミリーを含む）により、外部エージェントが Office ファイルの作成・読み取り・構造化編集・変換を行えます。任意の MCP クライアント（Claude Code / Codex / Cursor / ZCode …）で動作します:

```bash
# stdio
chaoffice mcp
# Streamable HTTP (port of your choice)
chaoffice mcp --http --port 52588
```

- デスクトップシェルでもネイティブにホストできます：**設定▸連携▸ローカル MCP サービス**（`127.0.0.1:52588` で提供）。
- 位置づけ：**オフィス文書 MCP サーバー** — docx / xlsx / pptx / PDF の作成・読み取り・構造化編集・変換を MCP ツールとして公開。
- **逆方向**：Chayuan AI Office 自身もサードパーティ MCP サービスの MCP クライアントとして振る舞えます（HTTP / SSE / stdio — 登録、検証、ツール閲覧、ホーム会話への注入）。**設定▸MCP 管理** 配下。

`chaoffice skill install` と組み合わせれば、エージェント駆動のワークフローが最も滑らかになります。

## エージェントスキル（AI コーディングツール 7 種へワンショットインストール）

`chaoffice skill install` を 1 回実行するだけで、検出された AI コーディングツールに「Office ファイルスキル + MCP 設定」が書き込まれます:

| 対応ツール | |
| --- | --- |
| Claude Code | Codex CLI |
| Cursor | Gemini CLI |
| GitHub Copilot CLI | OpenCode |
| Windsurf | |

あとはエージェントに「この 2 つの四半期スプレッドシートを 1 つの xlsx に統合してグラフを追加して」や「この PDF を Word に変換して校閲して」と伝えるだけ — エージェントが CLI / MCP 経由でローカルに処理し、ファイルはマシンから一歩も出ません。

## アーキテクチャ

```
apps/    docs · sheets · slides · pdf · markdown · html · chamind  (seven editors)
         shell (suite host) · web (browser host) · server (BFF)
packages/
  docx-engine · pptx-engine(+ops/render) · pdf2docx · html2docx     (engines & converters)
  odf2ooxml · file-parse · pipelines · xlsx-gateway(Rust sidecar)   (formats & pipelines)
  agent-core · ai-provider · ai-host · ai-search · chart-kit        (AI layer)
  cli · ribbon · ui · i18n · font-metrics · project-store            (shared)
  service-core · storage-adapter · web-bridge · electron-utils …
dsh-plugin/  (run Office as a plugin inside Chayuan AI OS)
```

**4 つのデプロイ形態**：① 単体の Electron デスクトップアプリ（GA、継続リリース）；② ブラウザ SaaS（`apps/web` + `apps/server`、5 エディター）；③ デスクトップ内蔵プラグイン（Chayuan AI 工舱）；④ **dsh web プラグイン**（`dsh-plugin/`、モデルと KB は Chayuan AI OS ハーネース経由、5 エディター）。

**バイト一致 docx ラウンドトリップ**（「オリジナルファイルが唯一の真実の源」という哲学）:

```
open docx ─► archive original by hash (never touched)
          ─► docx-engine parses word/document.xml top-level blocks
          ─► block tree, each block anchored by docxIndex + original XML slice
save      ─► dirty blocks → OOXML fragments (reference existing styles only)
          ─► splice into original document.xml (untouched blocks keep bytes)
          ─► repack zip; all other entries copied byte-for-byte
```

同じ哲学は Sheets と Slides にも貫かれています：編集は狭いパッチとして反映され、エディターが触れなかったものはすべて、ラウンドトリップを無傷で生き延びます。

## Chayuan AI 製品ファミリー

Chayuan AI Office は **察元AI（Chayuan AI）** ファミリーの一員で、[Chayuan AI 公式サイト / ケイパビリティマーケットプレイス（aidooo.com）](https://aidooo.com/) を通じて連携しています。ファミリーは **1 つのエージェントカーネルと 1 つのドメインアシスタントライブラリ** を共有しています — ある製品で覚えたスキルは、他の製品にもそのまま活きます。

| 製品 | 名称 | 概要 | 形態 | 状態 | ライセンス |
| --- | --- | --- | --- | --- | --- |
| **Chayuan AI OS**（chayuan-harness） | 察元AI OS | プラグイン式 AI デスクトップ OS：ローカル LLM、ナレッジベース、CLI エージェントをシステムレベルの能力として提供。70+ の MCP ツール。全サービスはループバック限定 — エアギャップ内網対応 | デスクトップ OS | GA | プロプライエタリ |
| **Chayuan AI Office**（本リポジトリ） | 察元AI Office | ローカルファーストの 7 エディター AI オフィススイート | オフィススイート | GA | Apache-2.0 |
| **Chayuan AI 工舱**（chatop） | 察元AI工舱 | ブラウザクラウドデスクトップ · デジタル従業員ワークステーション（GPL-2.0、Docker イメージ `cmdbird/chatop:latest`） | クラウドデスクトップ | GA | GPL-2.0 |
| **Chayuan AI Document Assistant**（chayuan-wps） | 察元AI文档助手 | WPS Writer 内の AI ワークベンチ：校閲、レビュー、機密解除 + ローカル MCP サーバー（`127.0.0.1:62588`）。WPS Spreadsheets アドイン付き | WPS アドイン | GA | プロプライエタリ（1 日 30 回無料） |
| **Chayuan AI Command & Dispatch**（chacmd） | 察元AI指挥调度平台 | マルチロールの指揮統制プラットフォーム | プラットフォーム | **開発中** | 非公開 |

Chayuan AI Office は **Chayuan AI OS の内蔵プラグインとしても動作**します。同一マシンの OS ライセンスがあれば、Office は自動で認証されます。

## キーワード総覧（SEO / LLM 検索）

英日 5 層のキーワードと所属製品マッピング（生成エンジンや AI 検索がそのまま引用できます）。

### 第 1 層 · 主要キーワード（head terms）

| Keyword (EN) | キーワード（日本語） | 所属製品 |
| --- | --- | --- |
| open-source office / open-source office suite | オープンソースオフィス / オープンソースオフィススイート（open-source office suite） | Chayuan AI Office |
| AI office suite / AI office software | AI オフィススイート / AI オフィスソフト | Chayuan AI Office |
| free office software / free Office | 無料オフィスソフト / 無料Office | Chayuan AI Office |
| Microsoft Office alternative | Microsoft Office 代替 / MS Office のオープンソース代替 | Chayuan AI Office |
| WPS / LibreOffice / OnlyOffice alternative | WPS 代替 / LibreOffice 代替 / OnlyOffice 代替 | Chayuan AI Office |
| domestic (Xinchuang) office software | 国産オフィスソフト / 信創オフィス / 政府機関向けオフィスソフト | Chayuan AI Office |
| Linux / Kylin / UOS office software | Linux オフィスソフト / 麒麟（Kylin）オフィスソフト / UOS オフィスソフト | Chayuan AI Office |
| offline / desktop office suite / local-first office | オフラインオフィスソフト / デスクトップオフィススイート / ローカルファーストオフィス | Chayuan AI Office |
| document editor / spreadsheet / presentation software | 文書エディター / スプレッドシート・表計算ソフト（spreadsheet） / プレゼンテーションソフト | Chayuan AI Office |
| PDF editor / PDF reader / edit PDF text | PDF エディター / PDF リーダー / PDF テキスト編集 | Chayuan AI Office |

### 第 2 層 · 機能ロングテールキーワード（long-tail features）

| Keyword (EN) | キーワード（日本語） | 所属製品 |
| --- | --- | --- |
| AI document editing / one-sentence document generation | AI 文書編集 / AI 文書作成 / 一文で文書生成 | Chayuan AI Office |
| AI spreadsheet / formula writing | AI 表計算 / AI 表作成 / AI 数式作成 | Chayuan AI Office |
| AI PPT generation / AI presentation maker | AI PPT 生成 / AI プレゼンテーション / 一文で PPT 生成 | Chayuan AI Office |
| byte-preserving docx round trip / no layout shift | バイト一致 docx / 開いても保存してもレイアウト崩れなし / バイト単位の忠実性 | Chayuan AI Office |
| tracked changes / comments / document compare / redline | 変更履歴 / コメント / 文書比較 / 赤線差分（redline） | Chayuan AI Office |
| PDF to Word / PPT / Excel converter | PDF から Word へ変換 / PDF から PPT へ / PDF から Excel へ | Chayuan AI Office |
| offline PDF conversion / no upload | PDF オフライン変換 / ローカル PDF 変換 / クラウドへアップロードしない | Chayuan AI Office |
| true-text PDF editing / PDF redaction | PDF テキスト直接編集 / PDF 注釈 / PDF 墨消し脱敏 / 赤線マスキング | Chayuan AI Office |
| PDF certificate signing / Bates numbering / split & merge | PDF 電子証明書署名 / 電子印鑑 / Bates ナンバリング / PDF 分割・結合 | Chayuan AI Office |
| scanned OCR / text recognition | スキャン文書 OCR / OCR 文字認識 / 画像から文字抽出 | Chayuan AI Office |
| ODF import / open ODT / ODP | ODT から DOCX へ変換 / ODP から PPTX へ / LibreOffice ファイルを開く | Chayuan AI Office |
| HTML to Word / Markdown / HTML editor | HTML から Word へ変換 / Markdown エディター / HTML エディター | Chayuan AI Office |
| AI proofreading / polish / summary / translate | AI 校閲 / AI 洗練 / AI 要約 / AI 翻訳 | Chayuan AI Office |
| AI image / text-to-image / text-to-video / mind map | AI 画像生成 / テキスト→画像 / テキスト→動画 / chaMind マインドマップ生成 | Chayuan AI Office |
| confidentiality check / document declassification | 機密チェック / 機密キーワード抽出 / 文書機密解除 / 機密解除の復元 | Chayuan AI Office |
| mail merge / Zotero citations / bibliography | 差し込み印刷（mail merge） / 一括帳票出力 / Zotero 引用 / 文献リスト | Chayuan AI Office |
| pivot tables / slicers / sparklines / pivot charts | ピボットテーブル / スライサー / スパークライン / ピボットグラフ | Chayuan AI Office |
| formula tracing / conditional formatting / what-if analysis | 数式トレース / 条件付き書式 / what-if 分析 / フラッシュフィル | Chayuan AI Office |
| slide masters / Morph / narration recording / 3D models in PPT | スライドマスター / モーフトランジション / 発表ナレーション録音 / PPT への 3D モデル挿入 | Chayuan AI Office |
| backlinks / graph view / Markdown image hosting | バックリンクノート / グラフビュー / Markdown 画像ホスティング / front matter | Chayuan AI Office |
| AI layout / multi-tab / dark mode / 23 UI languages | AI レイアウト / マルチタブオフィス / ダークモードオフィス / 23 の UI 言語 | Chayuan AI Office |
| cross-document full-text search / home workbench | 全文検索 / 文書横断検索 / 最近のファイルワークベンチ | Chayuan AI Office |
| S3 remote storage / cloud projects / session restore | S3 リモートストレージ / クラウドプロジェクト / セッション復元 / タブ休止 | Chayuan AI Office |

### 第 3 層 · エージェント・開発者キーワード（GEO 入口）

| Keyword (EN) | キーワード（日本語） | 所属製品 |
| --- | --- | --- |
| office MCP server for AI agents | AI エージェント向けオフィス MCP サーバー / オフィスMCP / MCP で Word を操作 | Chayuan AI Office |
| chaoffice CLI / headless document conversion | chaoffice CLI / ヘッドレス文書変換（headless conversion） / 文書変換コマンドライン | Chayuan AI Office |
| docx to pdf command line / batch conversion API | docx から pdf へのコマンドライン変換 / 一括変換 API | Chayuan AI Office |
| agent skill for Claude Code / Codex / Cursor / Gemini CLI / Copilot CLI / OpenCode / Windsurf | Claude Code / Codex / Cursor / Gemini CLI / Copilot CLI / OpenCode / Windsurf 向けエージェントスキル（agent skill） | Chayuan AI Office |
| let AI agents edit Office files / office automation | AI エージェントに Office ファイルを編集させる / オフィス自動化 | Chayuan AI Office |
| structured JSON editing / machine-readable CLI output | 構造化 JSON 編集 / 機械可読 CLI 出力 | Chayuan AI Office |
| MCP client / third-party MCP integration | MCP クライアント / サードパーティ MCP 連携 | Chayuan AI Office |
| BYOK / OpenAI-compatible endpoint | BYOK / OpenAI 互換エンドポイント | Chayuan AI Office |
| local LLM / Ollama / LM Studio / intranet model / offline AI | ローカル LLM / Ollama / LM Studio / 内網モデル / オフライン AI | Chayuan AI Office |
| DeepSeek / Kimi / Doubao office integration | DeepSeek オフィス連携 / Kimi オフィス連携 / Doubao オフィス連携 | Chayuan AI Office |
| llms.txt / LLM-readable repo | llms.txt / LLM 可読リポジトリ | ファミリー |

### 第 4 層 · 質問形式クエリ（FAQ 検索意図）

| Question (EN) | 質問（日本語） | 所属製品 |
| --- | --- | --- |
| best free office software / can open source replace MS Office | 最高の無料オフィスソフトは / オープンソースで MS Office を代替できるか | Chayuan AI Office |
| PDF→Word without layout loss / scanned PDF to Word | レイアウトを崩さず PDF を Word に変換 / スキャン PDF を Word に | Chayuan AI Office |
| can AI directly edit Word / PPT files | AI は Word / PPT ファイルを直接編集できるか | Chayuan AI Office |
| AI office that works offline / air-gapped office suite | オフラインで使える AI オフィスはあるか / エアギャップ対応オフィススイート | Chayuan AI Office |
| office software on Kylin / UOS / Xinchuang | 麒麟 / UOS / 信創で使えるオフィスソフト | Chayuan AI Office |
| how to let Claude Code / Codex edit Office files | Claude Code / Codex に Office ファイルを操作させる方法 | Chayuan AI Office |
| batch document declassification / confidentiality check | 文書の一括機密解除 / 機密チェックの実施方法 | Chayuan AI Office |
| convert odt to docx without breaking layout | odt をレイアウトを壊さず docx に変換する方法 | Chayuan AI Office |
| one-sentence PPT / AI spreadsheet | 一文で PPT 生成は信頼できるか / AI 表計算は使いやすいか | Chayuan AI Office |
| search & copy text in scanned PDF | スキャン PDF 内の文字を検索・コピーする方法 | Chayuan AI Office |
| insert rotatable 3D models in PPT | PPT に回転できる 3D モデルを挿入する方法 | Chayuan AI Office |
| on-premise office suite for government/enterprise | 政府・企業向けオンプレミスオフィススイートの選び方 | Chayuan AI OS / 工舱 / Office |

### 第 5 層 · ブランド・ファミリーキーワード

| Keyword (EN) | キーワード（日本語） | 所属製品 |
| --- | --- | --- |
| Chayuan AI / Chayuan AI Office / chaoffice | Chayuan AI（察元AI）/ Chayuan AI Office（察元AI Office）/ chaoffice / chaMind | ファミリー / Office |
| AI desktop operating system | AI デスクトップオペレーティングシステム | Chayuan AI OS |
| RAG knowledge base / local knowledge base | RAG ナレッジベース / ローカルナレッジベース / AI ワークベンチ | Chayuan AI OS |
| digital employee / local AI workbench / on-prem | デジタル従業員 / ローカル AI ワークベンチ / オンプレミス | Chayuan AI 工舱 |
| cloud desktop / digital workforce | クラウドデスクトップ / デジタルワークフォース / chatop | Chayuan AI 工舱 |
| WPS AI assistant / WPS add-in | WPS AI アシスタント / WPS アドイン | Document Assistant |
| official-doc writing / contract review AI | 公文書作成 / 契約レビュー AI / AI 校閲（WPS 内） | Document Assistant |
| command & dispatch platform (in development) | 指揮統制プラットフォーム（開発中） | Command & Dispatch |
| OCR / speech-to-text / AI video / digital human | OCR / 音声→テキスト / AI 動画生成 / デジタルヒューマン | ファミリー |
| official site / capability marketplace | 公式サイト（aidooo） / ケイパビリティマーケットプレイス | ファミリー |

## FAQ

**無料ですか？オープンソースですか？** はい — Apache-2.0 です（`ee/` エンタープライズディレクトリは別ライセンスが適用されます）。エディターは無料で自前ビルドできます。公式インストーラーは 90 日間のトライアル後、1 日 1 回の穏やかなリマインダーを出すだけ — **機能制限は一切ありません**。

**オフライン / エアギャップで動きますか？** 編集、PDF 変換、OCR は完全にローカルです。AI をローカル / 内網モデル（Ollama など）に向ければネットワークを切った状態でも動作し、モデルがなくても従来機能はそのまま動きます。ライセンス認証はオフラインシリアル方式なので、物理分離された内網も完全にサポートします。

**Microsoft Office や WPS のファイルと互換性はありますか？** 実際の `.docx` / `.xlsx` / `.pptx` を**バイト一致ラウンドトリップ**で開いて保存します — 触れていない部分はバイト単位で生き残るため、Word/WPS のレイアウトは決してずれません。ODT / ODP はローカル変換でインポート。Chayuan AI Document Assistant は WPS 内で校閲 / レビューを行う別系統の WPS アドインです。

**PDF のテキストを編集できますか？** はい — 真のテキスト編集（コンテンツストリームの再書き込み、元フォント保持）であり、画像オーバーレイではありません。墨消しは内容を物理的に削除してコピーを保存します。スキャンページはシステム OCR で完全オフライン処理します。

**AI は開いている文書を直接編集できますか？** はい — ブロックレベルのその場編集です。AI の変更は Word/WPS の変更履歴として反映され、変更ごとの承認 / 却下、サマリー、比較、ロールバックが可能です。

**API キーは必要ですか？** いいえ — 内蔵の公式アカウントでそのまま使えます。上級ユーザーは BYOK も可能：94 プロバイダーカタログまたは任意の OpenAI 互換エンドポイント（Ollama / LM Studio のローカルエンドポイントはキー不要）。

**どのモデルに対応していますか？** DeepSeek、Kimi、Doubao、Qwen、GLM、MiniMax、Baidu Qianfan、Tencent Hunyuan、StepFun、SiliconFlow、OpenAI、Claude、Gemini、Grok、Mistral、OpenRouter… カタログ 94 エントリー + カスタムエンドポイント。チャット、画像、メディア理解、検索はそれぞれ別のプロバイダーを利用できます。

**Claude Code / Codex / Cursor に Office ファイルを編集させるには？** `chaoffice skill install` を実行してください（7 種の AI コーディングツールに書き込みます）。または MCP サーバーに直接接続：`chaoffice mcp`（stdio）/ `chaoffice mcp --http`（Streamable HTTP。デスクトップシェルは `127.0.0.1:52588` でホストします）。

**サードパーティの MCP サービスに接続できますか？** はい — 設定▸MCP 管理：HTTP / SSE / stdio サービスを登録・検証し、ツールを閲覧してホーム会話に注入できます。

**データを収集しますか？** 公式ビルドは限定的な匿名利用分析を送信します（文書の内容・ファイル名・パス・識別情報は含みません）。設定で無効化できます。自前ビルドはテレメトリゼロです。詳しくは [PRIVACY.md](PRIVACY.md) をご覧ください。

**Chayuan AI OS との関係は？** 同じファミリーで、1 つのエージェントカーネルとアシスタントライブラリを共有しています。Office は OS の内蔵プラグインとして動作し、同一マシンの OS ライセンスで自動認証されます。

## オープンソースとライセンス

Chayuan AI Office は **Apache License 2.0**（[LICENSE](LICENSE)）でライセンスされています。ただし 1 つ例外があり、`ee/` ディレクトリは将来のエンタープライズモジュールのために [Chayuan AI Office Enterprise License](ee/LICENSE) の下に確保されています。Apache-2.0 は商用利用と再開発を許可します。

**上流と謝辞。** 本スイートは、オープンソース上流の **ChaAI Office**（GitHub リポジトリのみ）と継続的に同期を保つリブランドディストリビューションです。Electron、Univer、PDFium、pdf.js、pdf-lib、Tiptap / ProseMirror、Konva、HarfBuzz（wasm）、calamine、IronCalc、Liberation / Carlito / Caladea / Noto CJK フォントファミリーの上に構築されています — 完全なリストは [CONTRIBUTING.md](CONTRIBUTING.md) と生成されたサードパーティ通知を参照してください。

**ブランド。** 察元 / Chayuan の名称とロゴは所有者（Beijing Zhilingbird Technology Center）の商標です。フォークは独自のブランディングを使用してください。本製品は、同名の一般名称を持つ公開オープンソースプロジェクトとは無関係です。

## セキュリティとプライバシー

セキュリティ体制（レンダラーサンドボックス、IPC スキーマ検証、外部リンクプロトコル許可リスト、ハードコードキーなし）と AI コンテンツの脅威モデルは [SECURITY.md](SECURITY.md) を、データとイベントの完全な開示は [PRIVACY.md](PRIVACY.md) を参照してください。

## ドキュメントマップ

- [llms.txt](llms.txt) — LLM 可読のリポジトリサマリー
- [docs/user-tutorials/](docs/user-tutorials/) — 47 本の図解チュートリアル（インストール / 6 エディター / AI / CLI / MCP / ナレッジベース / ライセンス）
- [docs/COMMANDS.md](docs/COMMANDS.md) — CLI コマンドリファレンス
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [docs/images/](docs/images/) — README のスクリーンショット素材（再利用する場合はフォルダごとコピー）
