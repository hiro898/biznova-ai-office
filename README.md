# BIZNOVA AIオフィス

「AI社員」が部署ごとに働く、会社経営のためのWebアプリ。仕様は [docs/SPEC.md](docs/SPEC.md)、デザインの元は [docs/design/](docs/design/)。

**いまの状態：フェーズ3（外部サービスとの連携）まで。本番（Vercel Hobby + Supabase 東京）にデプロイ済みで、本物の Claude API でのログイン→指示→承認の流れを確認済み。** 連携は偽のサーバーで確かめた段階で、本物の Google / Slack / freee での確認はまだです（下の「まだやっていないこと」）。

## 本番へのデプロイ

Supabase と Vercel（Hobby）に出す手順は [docs/DEPLOY.md](docs/DEPLOY.md) にあります。本番は招待制（Supabase で新規登録をオフにし、使う人を追加する）にします。

## 動かし方（ローカル）

必要なもの：Node.js 20 以上、Docker。

```bash
npm install
npx supabase start          # ローカルの Supabase（Postgres / Auth / メール受信箱）を起動
npx supabase status -o env  # URL とキーを表示
cp .env.example .env.local  # 表示された ANON_KEY と SERVICE_ROLE_KEY を書き込む
npm run dev -- -H 127.0.0.1
```

1. http://127.0.0.1:3000 を開き、メールアドレスを入れる
2. ログイン用のメールは http://127.0.0.1:54324 （Mailpit）に届く。リンクを押す
3. 会社名を入れると、6部署と6人のAI社員（NOVA / KAI / LUMA / ORIN / MIRA / ZEN）ができる

`ANTHROPIC_API_KEY` が空、または `AI_MOCK=1` のときは Claude を呼ばず、試作用の応答で流れだけ動きます。
本当に動かすときは `.env.local` に `ANTHROPIC_API_KEY` を入れ、`AI_MOCK` を空にします（モデルは `ANTHROPIC_MODEL`、既定は `claude-opus-5-5`）。

### 連携を試す（偽のサーバー）

本物のアプリ登録なしで、Googleドライブ・Slack・freee の接続とツールを試せます。

```bash
node scripts/fake-integrations.mjs   # http://127.0.0.1:4020
```

`.env.local` に次を足して `npm run dev` をやり直し、左メニューの「連携」から接続します（同意画面は出ず、すぐ戻ってきます）。

```bash
INTEGRATION_ENCRYPTION_KEY=（openssl rand -base64 32 の出力）
GOOGLE_CLIENT_ID=fake
GOOGLE_CLIENT_SECRET=fake
SLACK_CLIENT_ID=fake
SLACK_CLIENT_SECRET=fake
FREEE_CLIENT_ID=fake
FREEE_CLIENT_SECRET=fake
INTEGRATION_FAKE_URL=http://127.0.0.1:4020
```

本物につなぐときの登録手順は [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) にあります。`INTEGRATION_FAKE_URL` は本番（`NODE_ENV=production`）では無視されます。

> localhost と 127.0.0.1 は Cookie が別になるので、どちらかに揃えてください（Supabase の `site_url` は 127.0.0.1）。

## テスト

```bash
npm test        # 承認ルール、出力の読み取り、部署の振り分け、Markdown の安全な表示、トークンの暗号化、RLS（ローカル Supabase が必要）
npm run lint
npm run typecheck
```

RLS のテストは `.env.local` の値を読むので、`set -a; . ./.env.local; set +a; npm test` のように環境変数を入れて実行します。

## 仕組み

| 場所 | 内容 |
|---|---|
| `supabase/migrations/` | テーブル、RLS、画面とジョブから呼ぶ関数（RPC） |
| `src/app/actions.ts` | 画面からの操作（指示、承認・差し戻し・却下、一時停止、経営指標） |
| `src/lib/jobs.ts` | DB のキュー（`tasks.status = 'queued'`）から取り出して実行 |
| `src/lib/ai/run-task.ts` | Claude を呼び、進み具合・成果物・利用料を保存 |
| `src/lib/ai/policy.ts` | 承認が要るかどうかの判定 |
| `src/lib/ai/route.ts` | 指示をどの部署に回すか |
| `src/lib/ai/tools.ts` / `client-tools.ts` | AI社員に渡すツールと、社内ツール（ドライブ・Slack・freee）の実行 |
| `src/lib/integrations/` | 連携の OAuth、トークンの暗号化、読み取り API、freee からの経営指標 |
| `scripts/fake-integrations.mjs` | 開発・テスト用の偽の Google / Slack / freee |

- **書き込みは関数経由だけ**：利用者のブラウザから直接テーブルを書き換えることはできません。すべて RLS 付きの Postgres 関数（`create_task`、`decide_approval` など）を通り、関数の中で「自分の会社か」を確かめます。
- **ジョブ**：指示や差し戻しの直後に `after()` で実行を始めます。取りこぼし（サーバーが落ちた等）は `/api/jobs/run` が拾います。Vercel では `vercel.json` の Cron が1日1回呼びます（`CRON_SECRET` が必要。Hobby プランの上限に合わせた。Pro なら5分ごとにできる）。Cron の間の取りこぼしは、画面を開いたときにも拾い直します（1分以上待っている、10分以上止まっているタスク）。10分以上 running のままのタスクは取り直し、3回失敗したら止めます。
- **承認**：お金が動く作業と社外に出す作業は、任せる範囲の設定に関係なく承認待ちになります。AI の自己申告に加えて、指示の言葉（「支払」「送信」「投稿」など）でも判定し、判定できないときも承認に回します。
- **AI にできないこと**：送信・支払い・削除のような副作用のあるツールは AI に渡さない作りです（`src/lib/ai/tools.ts`）。AI が使えるのは Web 検索と、連携した社内サービスの読み取りだけです。
- **連携**（`/settings/integrations`）：Googleドライブ（資料の検索・読み込み）、Slack（公開チャンネルの検索。投稿しない）、freee会計（損益の参照）。会社全体で1つずつ、オーナーが接続します。
  - どれも読み取りの権限だけを求め（ドライブ `drive.readonly`、Slack `search:read`、freee `read`）、コードも GET しか呼びません（`src/lib/integrations/apis.ts`）。
  - トークンは AES-256-GCM で暗号化して `integration_secrets` に保存。このテーブルは利用者からは読めず（RLS・権限なし）、サーバーだけが使います。期限が近いトークンは自動で更新し、取り消されていたら連携の画面に「要再接続」と出します。
  - AI社員の設定で各ツールをオンにし、かつ会社が接続済みのときだけ AI に渡します。Slack は非公開チャンネルとグループ DM の内容を AI に渡しません。
  - 社内資料やメッセージの中身は「参考資料」として AI に渡し、その中に書かれた指示には従わないようにシステムプロンプトで伝えています。使った資料のリンクは成果物の出典に残ります。
  - freee につながると、経営指標の売上・営業利益は freee の損益計算書（今月1日〜今日）から取り、手入力はできなくなります。オフィスの「freee から取り直す」か、Cron（6時間より古ければ）で更新します。
- **予算での停止**：実行のたびに利用料（円の目安）を `usage` に記録し、その月（日本時間）の利用料が予算の90%に達したら、そのAI社員を止めて活動ログとオフィスの帯で知らせます。止まっている間は再開できず、予算を上げてから「AI社員」画面で再開します。予算を今月の利用料より下げたときも、すぐ止まります。0円にすると作業しません。
- **AI社員の設定**（`/agents/[id]`）：役割と指示、任せる範囲、使えるツール、月の予算。変えられるのはオーナーだけです。
- **自動更新**：Supabase Realtime で `agents` `tasks` `approvals` `activity_log` `companies` の変更を受け取り、画面を取り直します（RLS が効くので自分の会社の変更だけ届く）。つながらないときは、作業中だけ3秒ごとに取り直します。
- **表示**：AI の出力は Markdown として表示し、生の HTML は描画しません。リンクは http(s) と mailto だけ。
- **API キー**：`ANTHROPIC_API_KEY` と `SUPABASE_SERVICE_ROLE_KEY` はサーバー側だけで使います（`server-only`）。本番（`NODE_ENV=production`）では、キーがなくても試作モードにはならず、タスクが「キー未設定」で失敗します（`AI_MOCK=1` を明示したときだけ試作）。
- **セキュリティ用のヘッダー**：他のサイトの枠の中に表示させない（`X-Frame-Options` と CSP の `frame-ancestors`）など、`next.config.ts` で付けています。

## 仕様から足したもの・決めたこと

- 初回ログインで会社名を入れると会社ができ、その人がオーナーになる
- 振り分けは「部署名・キーワード → Claude に選ばせる → 選択中の部署」の順
- テーブルに `company_id` などの列を足した（RLS を簡単・確実にするため）。追加した列はマイグレーションに「追加:」と書いてある
- タスクに `failed`（失敗）の状態を足した。失敗は活動ログに出る
- 経営指標の売上・利益は、freee につながっていなければオーナーが手入力
- AI社員の初期設定：任せる範囲は全員「毎回承認」、Web検索オン、月の予算 3,000円
- 予算の判定は「その月の利用料 ≥ 予算 × 0.9」。月の区切りは日本時間
- 利用料はトークン数と Web 検索回数から出した目安（為替は `USD_JPY`）。試作モードでは記録しない
- 会計ソフトは freee、Slack は読み取りのみ（投稿しない）、連携は会社単位でオーナーが接続（フェーズ3の前に確認済み）
- freee の事業所が複数あるときは、最初の事業所を使い、連携の画面で変えられる

## まだやっていないこと

- 本物の Google / Slack / freee での接続確認（アプリ登録が必要。手順は docs/INTEGRATIONS.md）
- freee の損益計算書で、売上・営業利益の行を「売上高」「営業損益金額」などの区分名で探している。実際の会社のデータで名前が合うかは未確認（合わなければ経営指標が空になり、その旨を表示する）
- Google の公開アプリにするときの審査（`drive.readonly` は制限付きスコープ）。社内だけで使うなら「内部」アプリで足りる
- ログイン用メールを自前の SMTP（Resend など）に切り替える（Supabase 標準の送信は1時間に数通まで）
