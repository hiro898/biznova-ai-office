# BIZNOVA AIオフィス

「AI社員」が部署ごとに働く、会社経営のためのWebアプリ。仕様は [docs/SPEC.md](docs/SPEC.md)、デザインの元は [docs/design/](docs/design/)。

**いまの状態：フェーズ2（任せ方の設定）まで。** フェーズ3はまだです（下の「まだやっていないこと」）。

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

> localhost と 127.0.0.1 は Cookie が別になるので、どちらかに揃えてください（Supabase の `site_url` は 127.0.0.1）。

## テスト

```bash
npm test        # 承認ルール、出力の読み取り、部署の振り分け、Markdown の安全な表示、RLS（ローカル Supabase が必要）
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

- **書き込みは関数経由だけ**：利用者のブラウザから直接テーブルを書き換えることはできません。すべて RLS 付きの Postgres 関数（`create_task`、`decide_approval` など）を通り、関数の中で「自分の会社か」を確かめます。
- **ジョブ**：指示や差し戻しの直後に `after()` で実行を始めます。取りこぼし（サーバーが落ちた等）は `/api/jobs/run` が拾います。Vercel では `vercel.json` の Cron が5分ごとに呼びます（`CRON_SECRET` が必要。Hobby プランの Cron は1日1回まで）。10分以上 running のままのタスクは取り直し、3回失敗したら止めます。
- **承認**：お金が動く作業と社外に出す作業は、任せる範囲の設定に関係なく承認待ちになります。AI の自己申告に加えて、指示の言葉（「支払」「送信」「投稿」など）でも判定し、判定できないときも承認に回します。
- **AI にできないこと**：送信・支払い・削除のような副作用のあるツールは AI に渡さない作りです（`src/lib/ai/tools.ts`）。いま AI が使えるのは Web 検索だけです。
- **予算での停止**：実行のたびに利用料（円の目安）を `usage` に記録し、その月（日本時間）の利用料が予算の90%に達したら、そのAI社員を止めて活動ログとオフィスの帯で知らせます。止まっている間は再開できず、予算を上げてから「AI社員」画面で再開します。予算を今月の利用料より下げたときも、すぐ止まります。0円にすると作業しません。
- **AI社員の設定**（`/agents/[id]`）：役割と指示、任せる範囲、使えるツール、月の予算。変えられるのはオーナーだけです。
- **自動更新**：Supabase Realtime で `agents` `tasks` `approvals` `activity_log` `companies` の変更を受け取り、画面を取り直します（RLS が効くので自分の会社の変更だけ届く）。つながらないときは、作業中だけ3秒ごとに取り直します。
- **表示**：AI の出力は Markdown として表示し、生の HTML は描画しません。リンクは http(s) と mailto だけ。
- **API キー**：`ANTHROPIC_API_KEY` と `SUPABASE_SERVICE_ROLE_KEY` はサーバー側だけで使います（`server-only`）。

## 仕様から足したもの・決めたこと

- 初回ログインで会社名を入れると会社ができ、その人がオーナーになる
- 振り分けは「部署名・キーワード → Claude に選ばせる → 選択中の部署」の順
- テーブルに `company_id` などの列を足した（RLS を簡単・確実にするため）。追加した列はマイグレーションに「追加:」と書いてある
- タスクに `failed`（失敗）の状態を足した。失敗は活動ログに出る
- 経営指標の売上・利益はオーナーが手入力（フェーズ3で会計データに置き換え）
- AI社員の初期設定：任せる範囲は全員「毎回承認」、Web検索オン、月の予算 3,000円
- 予算の判定は「その月の利用料 ≥ 予算 × 0.9」。月の区切りは日本時間
- 利用料はトークン数と Web 検索回数から出した目安（為替は `USD_JPY`）。試作モードでは記録しない
- Googleドライブ・Slack・会計ソフトのスイッチは保存できるが、フェーズ3まで AI には渡さない

## まだやっていないこと

- フェーズ3：Googleドライブ・Slack・会計ソフトとの連携
- 本物の Claude API での動作確認（ローカルの偽 API サーバーで、送る内容と受け取りの処理は確認済み）
- 本番の Supabase / Vercel へのデプロイ
