# 本番へのデプロイ手順（Supabase + Vercel Hobby）

この手順で、GitHub の `hiro898/biznova-ai-office` を Vercel（無料の Hobby プラン）に出し、データベースとログインを Supabase に置きます。
かかる時間は30分ほどです。上から順に進めてください。

> **Vercel Hobby は個人・非商用の利用向けのプランです。** 会社の業務で本格的に使うときは Pro への切り替えを検討してください（Pro にしたら `vercel.json` の Cron を5分ごと `*/5 * * * *` に戻せます）。

## 0. 用意するもの

- GitHub アカウント（リポジトリは作成済み）
- [Supabase](https://supabase.com/) のアカウント（無料プランで可）
- [Vercel](https://vercel.com/) のアカウント（GitHub でログインすると楽）
- Claude API のキー：[Claude Console](https://console.anthropic.com/) の「API Keys」で作る
  - **先に「Limits」で月の利用上限を決めておく**ことをおすすめします。アプリ側にも AI社員ごとの月の予算（初期値 3,000円、90% で停止）がありますが、二重の安全装置になります
- 自分のパソコンに Node.js 20 以上（データベースの準備に使います）

## 1. Supabase のプロジェクトを作る

1. Supabase で「New project」
   - Region：**Northeast Asia (Tokyo)**（Vercel 側も東京 `hnd1` にしてあります）
   - Database Password：強いものを作り、控えておく
2. できたら「Project Settings」→「General」の **Project ID**（`abcdefghijklmnop` のような文字列）を控える

## 2. データベースの準備（テーブルと権限）

自分のパソコンで、リポジトリを手元に取ってから実行します。

```bash
git clone https://github.com/hiro898/biznova-ai-office.git
```

```bash
cd biznova-ai-office
```

```bash
npm install
```

```bash
npx supabase login
```

```bash
npx supabase link --project-ref ここにProject_ID
```

```bash
npx supabase db push
```

`db push` で `supabase/migrations/` の3つのファイルが順に適用されます（途中でデータベースのパスワードを聞かれます）。

> パソコンで CLI を使えないときは、Supabase の「SQL Editor」に `supabase/migrations/` の3つのファイルの中身を **ファイル名の順に** 貼り付けて実行しても同じです。

## 3. ログインの設定（招待制にする）

本物の Claude API キーを使うので、**知らない人が登録して AI を動かせないよう、招待制にします。**

1. 「Authentication」→「Sign In / Providers」
   - **Email** が有効になっていることを確認
   - **Allow new users to sign up** を **オフ**
2. 「Authentication」→「Users」→「Add user」→「Create new user」
   - 使う人のメールアドレスを入れ、**Auto Confirm User** にチェック（パスワードは適当な長いもので構いません。ログインはメールのリンクで行います）
   - 使う人が増えたら、同じようにここで追加します
3. 「Authentication」→「URL Configuration」は、手順5で Vercel の URL が分かってから設定します

> ログイン用メールは Supabase 標準の送信を使います。**1時間に数通まで**しか送れないので、何度も試すと「送信回数の上限」と表示されます。人を招くようになったら「Authentication」→「Emails」→「SMTP Settings」で Resend などの送信サービスに切り替えてください。

## 4. キーを控える

「Project Settings」→「API Keys」

| 画面の名前 | 入れる環境変数 |
|---|---|
| Project URL（`https://xxxx.supabase.co`） | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` `public`（または Publishable key） | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` `secret`（または Secret key） | `SUPABASE_SERVICE_ROLE_KEY` |

`service_role`（Secret key）は全データを読み書きできる鍵です。Vercel の環境変数以外には貼らないでください。

## 5. Vercel にデプロイする

1. Vercel で「Add New…」→「Project」→ GitHub の `biznova-ai-office` を「Import」
   - 一覧に出ないときは「Adjust GitHub App Permissions」でこのリポジトリへのアクセスを許可
2. Framework Preset は **Next.js**（自動で選ばれます）。Root Directory はそのまま
3. 「Environment Variables」に次を入れる

| 名前 | 値 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 手順4 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 手順4 |
| `SUPABASE_SERVICE_ROLE_KEY` | 手順4 |
| `ANTHROPIC_API_KEY` | Claude Console で作ったキー |
| `ANTHROPIC_MODEL` | `claude-opus-5-5`（変えなければ入れなくても同じ） |
| `USD_JPY` | `155` など（利用料の円換算の目安） |
| `CRON_SECRET` | 長いランダムな文字列。例：`openssl rand -hex 32` の出力 |
| `INTEGRATION_ENCRYPTION_KEY` | `openssl rand -base64 32` の出力（連携を使わなくても入れておく） |

   `AI_MOCK` と `INTEGRATION_FAKE_URL` は **入れません**。

4. 「Deploy」。数分で `https://biznova-ai-office-xxxx.vercel.app` のような URL ができます
5. その URL を `NEXT_PUBLIC_SITE_URL` として環境変数に追加し、「Deployments」→ 最新のものの「…」→「Redeploy」
   （入れなくても Vercel の本番 URL を自動で使いますが、独自ドメインにしたときのために入れておくと確実です）

## 6. Supabase に Vercel の URL を教える

Supabase の「Authentication」→「URL Configuration」

- **Site URL**：`https://（VercelのURL）`
- **Redirect URLs**：`https://（VercelのURL）/auth/callback` を追加

これを忘れると、ログインのメールのリンクを押しても、ローカル（localhost）に飛んでしまいます。

## 7. 動作確認

1. 本番の URL を開き、手順3で追加したメールアドレスでログイン（メールのリンクを押す）
2. 会社名を入れる → 6部署・6人のAI社員ができる
3. 追加していないメールアドレスでは「このメールアドレスは登録されていません」と出ることを確認
4. 「マーケで競合を調査」などを指示 → 数十秒〜数分で承認待ちに出る（本物の Claude が作るので、試作のときより時間がかかります）
5. 成果物を開き、内容・出典が出ていることを確認して承認
6. 「AI社員」の画面で、その月の利用料が増えていることを確認
7. Claude Console の「Usage」でも利用が記録されていることを確認

うまくいかないときは、Vercel の「Logs」で `[runTask]` `[jobs]` を探してください。タスクが「失敗」になった理由は活動ログにも出ます。

## Hobby プランでの動き

- 指示・承認・差し戻しの直後に、その場で AI の作業を始めます（関数の実行時間は最長300秒）
- 作業が300秒を超えて途中で切れた、サーバーが落ちたなどの取りこぼしは、次のときに拾い直します
  - 誰かがオフィス・AI社員・活動ログの画面を開いたとき（1分以上待っている、または10分以上止まっているタスクがあれば再開）
  - 毎日1回の Cron（日本時間の午前3時ごろ。Hobby の Cron は時刻が最大1時間ずれます）
- freee の経営指標の自動更新も、この1日1回の Cron で行います（画面の「freee から取り直す」でいつでも更新できます）

## 連携（Googleドライブ・Slack・freee）を本番で使うとき

[docs/INTEGRATIONS.md](INTEGRATIONS.md) の手順でアプリを登録し、戻り先 URI には本番の URL を使います。

```
https://（VercelのURL）/api/integrations/google_drive/callback
https://（VercelのURL）/api/integrations/slack/callback
https://（VercelのURL）/api/integrations/freee/callback
```

発行されたクライアントID・シークレットを Vercel の環境変数に入れて Redeploy すると、連携の画面に「接続する」が出ます。

## 更新するとき

- コードの更新：GitHub の `main` に push すると、Vercel が自動でデプロイします
- `supabase/migrations/` にファイルが増えたとき：**デプロイの前に** 手元で `npx supabase db push` を実行します

## 気をつけること

- Supabase の無料プランは、1週間ほど使われないとプロジェクトが一時停止します（ダッシュボードから再開できます）
- `INTEGRATION_ENCRYPTION_KEY` を変えると、保存済みの連携が読めなくなります（各サービスに接続し直せば直ります）
- `SUPABASE_SERVICE_ROLE_KEY`・`ANTHROPIC_API_KEY`・`CRON_SECRET` は、名前に `NEXT_PUBLIC_` を付けないでください（ブラウザに出てしまいます）
