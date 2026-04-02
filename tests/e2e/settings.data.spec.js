// How to run: start the dev server via `npm run start`.
// Requires storage snapshot from initialize.smoke.spec.js.
// Focus: Settings > Data menu modal display and validation tests.

import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

function settingsUrl() {
  if (BASE_URL.includes('?')) return `${BASE_URL}&page=settings`;
  return `${BASE_URL}?page=settings`;
}

async function navigateToDataMenu(page) {
  await page.goto(settingsUrl());
  await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
  await page.locator('[name="content-container"] ul.list-group [name="data"]').click();
  await expect(page.locator('.breadcrumb li.active')).toHaveText('data');
}

test.describe('Settings Data menu', () => {
  test('New Chain モーダルのバリデーション（空入力/必須項目チェック）', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // New Chain クリック
    await page.locator('[name="new_chain"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('接続先ブロックチェーンの登録');
    
    // 基本項目の存在確認
    await expect(modal.locator('input[name="name"]')).toBeVisible();
    await expect(modal.locator('input[name="chain"]')).toBeVisible();
    await expect(modal.locator('input[name="url"]')).toBeVisible();
    
    // 空入力で登録ボタン押下でバリデーションエラー
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('入力してください')).toBeVisible();
    
    // 中止ボタンで閉じる
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('New Wallet モーダルのバリデーション（空入力チェック）', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // New Wallet クリック
    await page.locator('[name="new_wallet"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('ウォレットの新規作成');
    
    // 空入力で追加ボタン押下
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('入力してください')).toBeVisible();
    
    // 正常入力（実際には作成されるが、テスト環境では成功確認のみ）
    await modal.locator('input[name="name"]').fill('Test Wallet');
    // 作成処理は時間がかかるため中止
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('Import Wallet モーダルのバリデーション（ファイル/パスワード必須）', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // Import Wallet クリック
    await page.locator('[name="import_wallet"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('ウォレットをインポート');
    
    // ファイル未選択で読込ボタン押下
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('ウォレットファイルを入力してください')).toBeVisible();
    
    // パスワード未入力チェック（ファイル選択はスキップし、パスワードフィールド直接確認）
    const passwordInput = modal.locator('input[type="password"]');
    await expect(passwordInput).toBeVisible();
    
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('Export Data モーダルの表示と基本操作', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // Export Data クリック
    await page.locator('[name="export_data"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('格納データをファイルにエキスポート');
    
    // ウォレット含める/含めないスイッチ
    const includeWalletSwitch = modal.locator('input[name="incwal"]');
    await expect(includeWalletSwitch).toBeChecked();
    
    // ウォレット含める場合はパスワード必須
    const passwordInput = modal.locator('input[type="password"]').first();
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toBeEnabled();
    
    // ウォレット含めない場合はパスワード無効化
    await includeWalletSwitch.click();
    await expect(passwordInput).toBeDisabled();
    
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('Import Data モーダルのファイル選択とオプション確認', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // Import Data クリック
    await page.locator('[name="import_data"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('データをインポート');
    
    // ファイル入力フィールド
    const fileInput = modal.locator('input[name="file"]');
    await expect(fileInput).toBeVisible();
    
    // マージオプション（デフォルトON）
    const mergeSwitch = modal.locator('input[name="merge"]');
    await expect(mergeSwitch).toBeChecked();
    
    // ウォレット含めるオプション（デフォルトON）
    const includeWalletSwitch = modal.locator('input[name="incwal"]');
    await expect(includeWalletSwitch).toBeChecked();
    
    // ファイル未選択で読込ボタン押下
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('データファイルを入力してください')).toBeVisible();
    
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });
});