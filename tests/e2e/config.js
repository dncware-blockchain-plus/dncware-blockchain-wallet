// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

import path from 'path';

// テスト用設定パラメータ
export const TEST_CONFIG = {
  // テストで使用するコインID（存在する可能性のあるID）
  TEST_COIN_IDS: [
    'c033149838',
  ],
  
  // テストで使用するNFT ID（存在する可能性のあるID）
  TEST_NFT_IDS: [
    'c017083409',
  ],
  
  // テスト用パスワード
  TEST_PASSWORD: 'Playwright-Init-Password',
  
  // テスト用ウォレット名
  TEST_WALLET_NAME: 'Playwright Wallet',
  
  // テスト用チェーン設定（src/config.jsのデフォルトチェーンをベースに作成）
  TEST_ADDITIONAL_CHAIN: {
    name: 'trial_test',  // nameのみ変更、他は同じ
    chainID: 'trial.dncware-blockchain.biz',
    url: 'https://trial1.dncware-blockchain.biz'
  },
  
  // 初期チェーン名（src/config.jsのcfg_default_chain.nameと同じ）
  INITIAL_CHAIN_NAME: 'trial'
};

// テスト用パス設定
export const TEST_PATHS = {
  // ストレージスナップショットファイルのパス
  STORAGE_STATE_PATH: path.resolve('tests/e2e/.auth/storage-state.json')
};