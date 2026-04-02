// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

import fs from 'fs';
import path from 'path';
import { TEST_PATHS } from '../config.js';

const STORAGE_STATE_PATH = TEST_PATHS.STORAGE_STATE_PATH;

/**
 * WebStorageの復元処理（共通ヘルパー）
 * ページロード時にlocalStorageとsessionStorageを復元する
 * リロード時の重複実行を防ぐためのフラグ機能付き
 */
async function restoreWebStorage(page) {
  const raw = fs.readFileSync(STORAGE_STATE_PATH, 'utf-8');
  if (!raw) return;
  const snapshot = JSON.parse(raw);
  
  // フラグを使って一度だけ実行されるようにする
  await page.addInitScript(({ localStorage, sessionStorage }) => {
    // 既に復元済みの場合はスキップ
    if (window.__storageRestored) return;
    
    for (const [key, value] of localStorage) window.localStorage.setItem(key, value);
    for (const [key, value] of sessionStorage) window.sessionStorage.setItem(key, value);
    
    // 復元完了フラグを設定
    window.__storageRestored = true;
  }, snapshot);
}

/**
 * ストレージ状態ファイルが存在するかチェック
 */
function hasStorageSnapshot() {
  return fs.existsSync(STORAGE_STATE_PATH);
}

export {
  restoreWebStorage,
  hasStorageSnapshot,
  STORAGE_STATE_PATH
};