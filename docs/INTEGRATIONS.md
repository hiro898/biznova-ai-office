# 外部サービスとの連携の設定（フェーズ3）

BIZNOVA は Googleドライブ・Slack・freee会計に **読み取りだけ** でつなぎます。
接続は会社全体で1つずつ、オーナーが「連携」の画面（`/settings/integrations`）から行います。

使う前に、それぞれのサービスで「アプリ」を登録し、発行されたクライアントIDとシークレットを環境変数に入れます。
登録が済んでいないサービスは、連携の画面で「接続する」ボタンが出ません。

## 共通

| 環境変数 | 内容 |
|---|---|
| `INTEGRATION_ENCRYPTION_KEY` | 接続トークンを暗号化する鍵。`openssl rand -base64 32` で作る。**変えると保存済みの接続が読めなくなる**（接続し直せば直る） |
| `NEXT_PUBLIC_SITE_URL` | アプリの URL。戻り先（リダイレクト URI）はここから作る |

戻り先 URI は次の形です。各サービスに **そのまま** 登録します。

```
{NEXT_PUBLIC_SITE_URL}/api/integrations/google_drive/callback
{NEXT_PUBLIC_SITE_URL}/api/integrations/slack/callback
{NEXT_PUBLIC_SITE_URL}/api/integrations/freee/callback
```

例：本番が `https://biznova.example.com` なら `https://biznova.example.com/api/integrations/slack/callback`。

## Googleドライブ

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作る
2. 「API とサービス」→「ライブラリ」で **Google Drive API** を有効にする
3. 「OAuth 同意画面」を設定する
   - 社内（Google Workspace の同じ組織の人だけ）で使うなら **内部**。審査は要らない
   - 外部に公開するなら **外部**。`drive.readonly` は制限付きスコープなので、公開には Google の審査が要る。審査前はテストユーザーに登録した人だけ使える
   - スコープ：`https://www.googleapis.com/auth/drive.readonly`、`https://www.googleapis.com/auth/userinfo.email`
4. 「認証情報」→「OAuth クライアント ID」→ 種類は **ウェブ アプリケーション**。承認済みのリダイレクト URI に上の戻り先を入れる
5. `GOOGLE_CLIENT_ID` と `GOOGLE_CLIENT_SECRET` に入れる

AI が読むのは、接続した人が見られるファイルのうち、検索で当たった上位のもの（Google ドキュメント・スプレッドシート・スライドはテキストに変換、ほかはテキストファイルだけ）です。

## Slack

1. [api.slack.com/apps](https://api.slack.com/apps) →「Create New App」→「From scratch」
2. 「OAuth & Permissions」
   - Redirect URLs に上の戻り先を入れる
   - **User Token Scopes** に `search:read` だけを入れる（Bot Token Scopes は何も要らない）
3. 「Basic Information」の Client ID と Client Secret を `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` に入れる
4. 他のワークスペースでも使うなら「Manage Distribution」で配布を有効にする

投稿の権限は求めないので、BIZNOVA から Slack に書き込むことはできません。検索結果のうち、非公開チャンネルとグループ DM のものは AI に渡しません。
ユーザートークンなので、検索できる範囲は接続したオーナーが Slack で見られる範囲と同じです。

## freee会計

1. freee アプリストアの開発者向けページ（freee Developers Community から入れる）でアプリを新規作成する
2. コールバック URL に上の戻り先を入れる
3. 権限は **参照（read）** だけにする。会計の「レポート」と「事業所」を参照できるようにする
4. Client ID と Client Secret を `FREEE_CLIENT_ID` / `FREEE_CLIENT_SECRET` に入れる

接続すると、オーナーが見られる事業所の一覧を取り、最初の事業所を使います（連携の画面で変えられます）。
経営指標の「今月の売上」「営業利益」は、損益計算書（`/api/1/reports/trial_pl`、今月1日〜今日）の **売上高** と **営業損益金額** の行から取ります。
勘定科目の区分名が会社によって違い、見つからないときは空になり、その旨を表示します（区分名の候補は `src/lib/integrations/apis.ts` の `findTotal`）。

freee のリフレッシュトークンは使うたびに入れ替わります。BIZNOVA は新しいものを保存し直しますが、同時に2つの処理が更新しようとすると片方が失敗し、「要再接続」になることがあります。そのときは接続し直してください。

## 開発・テスト用の偽サーバー

```bash
node scripts/fake-integrations.mjs   # http://127.0.0.1:4020
```

`INTEGRATION_FAKE_URL=http://127.0.0.1:4020` と、クライアントID・シークレットに適当な値（`fake` など）を入れると、すべての通信が偽サーバーに向きます。
同意画面は出ず、すぐに接続済みで戻ってきます。本番（`NODE_ENV=production`）では `INTEGRATION_FAKE_URL` は無視されます。

偽サーバーには、テスト用に次の入り口もあります。

| URL | 内容 |
|---|---|
| `/_calls` | 受けた呼び出しの一覧 |
| `/_expire` | アクセストークンを失効させる（Slack を除く。更新の流れを試す） |
| `/_revoke?provider=slack` | 接続を取り消す（「要再接続」を試す） |
