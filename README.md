# DNCWARE Blockchain+ Wallet

DNCWARE Blockchain+ 向けの**静的Webページ**ベースのブロックチェーンウォレットです。ブロックチェーン上でのNFTの管理、スマートコントラクトの実行などが行えます。

このアプリケーションは静的HTMLファイルとして動作し、Webサーバーにデプロイするだけで利用できます。

## Trademarks

- 「DNCWARE」、「DNCWARE Blockchain+」は、東芝デジタルソリューションズ株式会社の日本またはその他の国における登録商標または商標です。
- その他、本書に記載されている社名および商品名はそれぞれ各社が商標または登録商標として使用している場合があります。

## 主な機能

- **ウォレット管理**: 複数チェーン対応のウォレット
- **NFT管理**: NFTの表示・管理・転送
- **スマートコントラクト**: コントラクトの実行とプロキシ機能
- **セキュア認証**: パスワードベースの暗号化ストレージ
- **マルチチェーン**: 複数のブロックチェーンネットワークに対応

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## 重要な注意事項

**セキュリティ**: このウォレットはクライアントサイドでのみ動作し、秘密鍵は暗号化されてブラウザのlocalStorageに保存されます。パスワードは忘れないよう注意してください。

## デプロイ

- DNCWARE Blockchain+ ブロックチェーンへの接続
- 静的ファイルを配信できるWebサーバー

### デプロイ手順

1. **ファイルの配置**
   
   `src/` ディレクトリ内のすべてのファイルをWebサーバーのドキュメントルートにコピーします。

2. **設定の更新**
   
   `config.js` ファイルでブロックチェーン（接続先ノード）の設定を行います：
   
   ```javascript
   var cfg_default_chain = [
       {
           name: 'your-network',
           chainID: 'your-blockchain-network.com',
           url: 'https://node1.your-blockchain-network.com'
       },
       {
           name: 'backup-network',
           chainID: 'backup.your-blockchain-network.com',
           url: 'https://backup1.your-blockchain-network.com'
       }
   ];
   ```
   
   **補足**: `src/config.js`はウォレット初期化時点で設定されるブロックチェーン情報です。ウォレットのユーザーは、ウォレットアプリの設定画面から追加チェーンを後から登録することができます。ユーザーが追加した情報はブラウザの localStorage に保存されます。

3. **アクセス**
   
   ブラウザで `index.html` にアクセスしてアプリケーションを使用します。

## 開発・テスト環境

このセクションは開発者向けの情報です。実際のデプロイには不要です。

### テスト環境のセットアップ

1. **依存関係のインストール（テスト用）**
   ```bash
   npm install
   ```

2. **Playwrightブラウザのインストール（E2Eテスト用）**
   ```bash 
   npx playwright install
   ```

3. **テスト用ブロックチェーン設定**
   
   **Playwright E2Eテスト**：
   - 設定：`tests/e2e/config.js`でテスト専用パラメータを定義
   - 実際の使用箇所と用途：
     - `initialize.smoke.spec.js` - TEST_CONFIG の全項目を使用（初期化フロー）
       - `TEST_PASSWORD`: アプリのパスワード
       - `TEST_WALLET_NAME`: ウォレット名
       - `TEST_COIN_IDS`、`TEST_NFT_IDS`: コイン・NFT作成
   - `INITIAL_CHAIN_NAME`: 初期チェーン選択確認用
   - `TEST_ADDITIONAL_CHAIN`: 追加チェーン作成
     - `login.view.spec.js` - TEST_CONFIG.TEST_PASSWORD
     - `settings.actions.spec.js` - TEST_CONFIG.TEST_PASSWORD（パスワード変更テスト）
     - `wallet.lifecycle.spec.js` - TEST_CONFIG.TEST_PASSWORD（ウォレット操作）
   
   ```javascript
   // tests/e2e/config.js の実際の設定内容
   export const TEST_CONFIG = {
       TEST_COIN_IDS: ['c033149838'],
       TEST_NFT_IDS: ['c017083409'], 
       TEST_PASSWORD: 'Playwright-Init-Password',
       TEST_WALLET_NAME: 'Playwright Wallet',
       TEST_ADDITIONAL_CHAIN: {
           name: 'trial_test',
           chainID: 'trial.dncware-blockchain.biz',
           url: 'https://trial1.dncware-blockchain.biz'
       },
       INITIAL_CHAIN_NAME: 'trial'
   };
   ```

## ローカル開発・テストサーバー

**注意**: 以下は開発・テスト用の情報です。本番環境では通常のWebサーバーに静的ファイルをデプロイしてください。

### テスト用サーバー起動

```bash
# テスト用開発サーバーを起動（ポート8001）
npm start

# または直接実行
node tests/server.js
```

### アクセス

- **URL**: http://localhost:8001/index.html
- **ポート**: 8001

## 開発・テスト環境

### テスト用ツールのインストール

**注意**: 以下は開発・テスト環境の構築用です。本番デプロイには不要です。

```bash
# テスト・開発用依存関係のインストール
npm install
```

### Jestテスト（ユニットテスト）

```bash
# 全テスト実行
npm test

# 監視モード
npm run test:watch

# カバレッジ付き実行
npm run test:coverage

# HTML検証
npm run validate:html
```

### Playwrightテスト（E2Eテスト）

```bash
# 1. テスト用サーバーを起動（別のターミナル）
npm start

# 2. E2Eテストを実行
npm run test:e2e

# UIモードでテスト実行
npm run test:e2e:ui

# デバッグモード
npm run test:e2e:debug
```

## プロジェクト構造

```
├── src/                          # アプリケーションソースコード
│   ├── index.html               # メインHTMLファイル
│   ├── config.js                # ブロックチェーン接続設定
│   ├── main.js                  # アプリケーションメイン
│   ├── util.js                  # ユーティリティ関数
│   ├── crypto.js                # 暗号化・署名機能
│   ├── kvs.js                   # Key-Valueストレージ
│   ├── data.js                  # データ管理機能
│   ├── eth.js                   # Ethereum連携
│   ├── show_*.js                # 画面表示機能
│   ├── custom.css               # カスタムスタイル
│   └── dncware-blockchain-browser-api.mjs  # ブロックチェーンAPI
├── tests/                        # テストファイル
│   ├── *.test.js                # Jestユニット・統合テスト
│   ├── e2e/                     # Playwright E2Eテスト
│   ├── server.js                # 開発用静的ファイルサーバー
│   └── setupJest.js             # Jest設定
├── jest.config.js               # Jest設定
├── playwright.config.js         # Playwright設定
├── eslint.config.mjs            # ESLint設定
└── package.json                 # NPM設定
```

## 開発

### コード品質

- **テストカバレッジ**: 全主要機能のユニットテスト・統合テスト（36テスト）
- **E2Eテスト**: 実際のユーザーフローをテスト
- **ESLint**: コード品質チェック（設定済み）
- **HTML検証**: html-validateによるHTML品質チェック
- **CommonJS対応**: Jest テスト用のモジュール化対応

### テスト戦略

1. **ユニットテスト**: 個別関数の動作検証（crypto.js, kvs.js）
2. **統合テスト**: モジュール間の連携検証
3. **E2Eテスト**: ブラウザでの実際の動作検証

## トラブルシューティング

### よくある問題

1. **ブロックチェーンに接続できない**
   - `config.js` の設定を確認
   - ブロックチェーン接続を確認
   - ブロックチェーンノードが稼働中か確認

2. **ポート8001が使用中**
   - `tests/server.js` の `PORT` 変数を変更
   - `playwright.config.js` の `baseURL` も更新

3. **テストが失敗する**
   - 開発サーバーが起動していることを確認
   - ブロックチェーンにアクセス可能か確認

4. **ウォレットが開けない**
   - パスワードが正しいか確認
   - ブラウザのlocalStorageをクリア
   - 別のブラウザで試行

