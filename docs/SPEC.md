# BIZNOVA AIオフィス 開発仕様書

> このファイルは Claude Code に渡すための仕様書です。
> プロジェクトのフォルダに置いて、Claude Code に「SPEC.md を読んで、フェーズ1から作って」と頼んでください。

---

## 1. 何を作るか

「AI社員」が部署ごとに働く、会社経営のためのWebアプリ。
CEO（利用者）は指示を出し、AIの成果物を承認・差し戻しして会社を回す。

- AI社員は Claude API で実際に動き、文章作成、調査、まとめを行う
- お金が動く作業や社外に出る作業は、必ず人の承認を通す
- すべての作業と判断は記録に残る

## 2. 技術スタック（推奨。変えたい場合は着手前に相談すること）

| 役割 | 採用 |
|---|---|
| フロントエンド | Next.js（App Router）+ TypeScript + Tailwind CSS |
| DB・認証・リアルタイム | Supabase（Postgres / Auth / Realtime） |
| AI | Anthropic Claude API（`@anthropic-ai/sdk`）。モデル名は環境変数で切り替え |
| 長い処理 | バックグラウンドジョブ（Inngest など。MVP では API Route と DB のキューでも可） |
| デプロイ | Vercel + Supabase |

環境変数：`ANTHROPIC_API_KEY`、`ANTHROPIC_MODEL`、`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`

## 3. デザイン

- 同梱の `design/` フォルダにある 3 画面（`Main` / `Approval` / `Agent`）の見た目に合わせる
  - これらは試作用の独自形式（`.dc.html`）。インライン CSS と `renderVals()` 内のデータを読めば見た目と動きが分かる
- 色：背景 `#080B11`、パネル `#0E1520`、線 `#1F2A3A`、文字 `#E6EDF5`、補助文字 `#8A97A8`、アクセント `#6E9BFF`、承認系 `#F5B547`
- フォント：Noto Sans JP（本文）、Space Grotesk（英字ラベル・数字）
- 状態の色：稼働中 = アクセント、承認待ち = `#F5B547`、待機中・一時停止 = `#8A97A8`
- スマホ幅ではサイドメニューが上に回り、カードは 1 列になる

## 4. 画面

### 4-1. オフィス（ダッシュボード） `/`
- 指示入力欄＋よく使う指示のボタン
- オフィスフロア：部署カード（コード、部署名、担当AI、状態、いまの作業、進み具合）
- 右の列：選択中の部署の詳細と次の作業、経営指標、承認待ちリスト（承認・差し戻し・中身を見る）
- ヘッダー：稼働中のAIの人数、通知（承認待ちの件数）
- 左メニュー：オフィス / AI社員 / 活動ログ

### 4-2. 承認レビュー `/approvals/[id]`
- 成果物の本文、AIの作業メモ（使ったツールと参照元）
- コメント欄、「承認して進める」「修正を依頼する」（コメント必須）「却下する」

### 4-3. AI社員の設定 `/agents/[id]`
- 役割と指示（システムプロンプトになる）
- 任せる範囲：毎回承認 / 大事なことだけ承認 / ほぼ任せる
- 使えるツールのオン・オフ
- 月の予算上限

### 4-4. 活動ログ `/log`
- 時刻と内容の一覧。指示、着手、完了、承認、差し戻しを記録

## 5. データモデル（Supabase / Postgres）

```
companies        id, name, created_at
members          id, company_id, user_id, role('owner'|'member')
departments      id, company_id, code, name, sort
agents           id, department_id, name, system_prompt, autonomy('every'|'important'|'auto'),
                 tools jsonb, monthly_budget_jpy, status('idle'|'run'|'wait'|'pause')
tasks            id, agent_id, instruction, status('queued'|'running'|'awaiting_approval'|'done'|'rejected'),
                 progress int, created_by, created_at, started_at, finished_at
deliverables     id, task_id, title, body_md, work_notes jsonb, version int
approvals        id, deliverable_id, decision('pending'|'approved'|'revise'|'rejected'),
                 comment, decided_by, decided_at
activity_log     id, company_id, actor('user'|'agent'), actor_id, text, created_at
usage            id, agent_id, month, input_tokens, output_tokens, cost_jpy
```

- すべてのテーブルに Row Level Security。自分の会社のデータだけ読めるようにする
- 画面の状態表示は Supabase Realtime で自動更新

## 6. AI社員の動き

1. 指示を受けたら、部署名やキーワードから担当を決める。分からなければ、Claude に担当部署を選ばせる
2. `tasks` に `queued` で登録する。担当が待機中なら、すぐ `running` にする
3. ジョブで Claude API を呼ぶ。システムプロンプトは `agents.system_prompt` に会社の基本情報を足したもの
4. ツールは `agents.tools` でオンのものだけ渡す（MVP は Web 検索のみ。ほかは後のフェーズ）
5. 途中経過で `progress` を更新し、結果を `deliverables` に保存する
6. 任せる範囲の設定に従って、`approvals` を作る。お金が動く作業と社外に出す作業は、どの設定でも必ず承認を通す
7. 差し戻されたら、コメントを付けて同じタスクをやり直す（`version` を増やす）
8. 実行のたびに `usage` を記録する。予算上限の 90% を超えたら止めて知らせる

## 7. 作る順番

### フェーズ1：動くMVP
- [ ] Next.js と Supabase の初期設定、ログイン（メールのマジックリンク）
- [ ] 会社と 6 部署・6 AI社員の初期データ（NOVA / KAI / LUMA / ORIN / MIRA / ZEN）
- [ ] オフィス画面（デザインどおり、データは DB から）
- [ ] 指示 → タスク登録 → Claude で実行 → 成果物の保存
- [ ] 承認レビュー画面と、承認・差し戻し・却下
- [ ] 活動ログ

### フェーズ2：任せ方の設定
- [ ] AI社員の設定画面（指示、任せる範囲、予算）
- [ ] 利用料の記録と予算での停止
- [ ] Realtime での自動更新

### フェーズ3：外部ツール
- [ ] Googleドライブ、Slack、会計ソフト（読み取りのみ）との連携
- [ ] 経営指標を会計データから表示（それまでは手入力）

## 8. 守ること

- API キーはサーバー側だけで使い、ブラウザに出さない
- AI の出力をそのまま HTML として表示しない（Markdown を安全に表示する）
- 外部へ送る、支払う、削除する操作は、承認なしでは実行できない作りにする
- 不明点は勝手に決めず、着手前に質問する
