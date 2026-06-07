# 3×3 爆破バトル

3×3 のマスで相手の位置を予想して爆破するシンプルなオンライン対戦ゲームです。

## 概要

- 3×3 の戦場
- プレイヤー2人で対戦
- 開始位置はお互いに選択
- ターン制で相手のマスを予想して爆破
- 爆破したマスは再度爆破可能
- 先に相手の位置を爆破した方が勝利
- オンライン接続は WebRTC のデータチャネルで動作

## 使い方

1. `index.html` をブラウザで開く
2. それぞれのプレイヤーが開始位置を選択
3. 片方が「ルーム作成」を押してルームを生成し、表示されたルームIDを相手に共有
4. もう片方は「参加」ボタンを押してルームIDを入力し、ルームに参加
5. 接続が自動で確立され、ホスト側が先攻でゲーム開始
6. 先に相手の位置を当てた方が勝利

## Firebase の準備

1. Firebase コンソールにアクセスして新しいプロジェクトを作成します。
2. プロジェクトのダッシュボードで「Realtime Database」を選択し、有効化します。
3. Realtime Database のルールを次のように設定します（開発用）。

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

## firebaseConfig の取得方法

### 1. Firebase プロジェクトを新規作成

1. [Firebase コンソール](https://console.firebase.google.com/) にアクセスして Google アカウントでログインします。
2. 「プロジェクトを作成」をクリックします。
3. プロジェクト名を入力（例：`battle-game`）して「続行」をクリックします。
4. その後の設定はデフォルトのまま「プロジェクトを作成」をクリックします。

### 2. Realtime Database を有効化

1. Firebase コンソールのプロジェクトダッシュボードで、左サイドバーから「Realtime Database」を選択します。
2. 「データベースを作成」をクリックします。
3. ロケーションを選択し、セキュリティルールは「テストモード」を選択します。
4. 「有効にする」をクリックして、データベースが作成されるまで待ちます。

### 3. Web アプリを登録

1. Firebase コンソールのプロジェクトダッシュボードで、左上の歯車アイコン ⚙ をクリックして「プロジェクトの設定」を開きます。
2. 「一般」タブが表示されます。
3. ページを下にスクロールして「マイアプリ」セクションを探します。
4. 「Web」アイコン（ `< >` のマーク）をクリックしてアプリを追加します。
5. アプリのニックネーム（例：`battle-game-web`）を入力して「アプリを登録」をクリックします。

### 4. firebaseConfig をコピー

1. 「アプリを登録」をクリックすると、Firebase SDK のセットアップコードが表示されます。
2. **以下のような `firebaseConfig` の部分だけをコピーします** ⚠️：

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef123456",
};
```

> **重要**：画面に表示される他のコード（`import` や `initializeApp` など）は無視してください。`firebaseConfig` だけでいいです。

3. `app.js` を開いて、先頭（1～20行目付近）にある `const firebaseConfig = { ... }` を、上でコピーした値で置き換えます。

### 5. セキュリティルールを設定

1. Firebase コンソールで「Realtime Database」を開きます。
2. 「ルール」タブをクリックします。
3. ルール内容を以下のように編集します（開発・テスト用）：

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

4. 「公開」をクリックして保存します。

> ⚠️ このルール設定は開発・テスト用です。本番環境では適切なセキュリティルールを設定してください。

## GitHub / Vercel への公開

### GitHub リポジトリ

✅ **完了**: https://github.com/rezoom0880-ctrl/hakoniwa

### Vercel デプロイ

✅ **完了**: Vercel ダッシュボードで `hakoniwa` プロジェクトにアクセスしてライブ URL を確認してください。

デフォルト設定で自動デプロイされるため、今後 GitHub にプッシュすると自動更新されます。

## セットアップチェックリスト

- [x] GitHub リポジトリ作成・プッシュ
- [x] Vercel にデプロイ
- [ ] Firebase config を `app.js` に設定
- [ ] ゲーム動作確認（2 ブラウザで対戦）

## ファイル

- `index.html` - ゲームの UI
- `style.css` - 見た目のスタイル
- `app.js` - ゲームロジックと WebRTC 接続
- `README.md` - プロジェクト説明と公開手順
