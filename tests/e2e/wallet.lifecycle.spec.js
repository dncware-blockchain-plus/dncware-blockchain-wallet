// ウォレットライフサイクル統合テスト
// Settings画面からの新規作成 → エクスポート → 削除 → インポートの完全なフローをテスト

import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';
import fs from 'fs';
import path from 'path';
import { TEST_CONFIG } from './config.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

// テスト用の一時ディレクトリ
const TEST_DOWNLOAD_DIR = path.join(process.cwd(), 'test-downloads');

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

async function dismissAllModals(page) {
  // Bootstrap の JS API でモーダルインスタンスを完全破棄し、DOM もクリアする
  // page.evaluate による DOM 操作だけでは Bootstrap JS の内部状態が残り、
  // CI 環境（低スペック）で非同期コールバックにより再表示される問題を回避
  await page.evaluate(() => {
    document.querySelectorAll('.modal').forEach(modal => {
      // Bootstrap 5 の Modal インスタンスを取得して破棄
      if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
        const instance = bootstrap.Modal.getInstance(modal);
        if (instance) {
          instance.hide();
          instance.dispose();
        }
      }
      // DOM も直接クリア
      modal.classList.remove('show');
      modal.style.display = 'none';
      modal.removeAttribute('aria-modal');
      modal.setAttribute('aria-hidden', 'true');
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => backdrop.remove());
    document.body.classList.remove('modal-open');
    document.body.style.removeProperty('overflow');
    document.body.style.removeProperty('padding-right');
  }).catch(() => {});
  // Bootstrap の hide アニメーション完了を待機（デフォルト 300ms）
  await page.waitForTimeout(500);
  // 二重チェック: まだ .modal.show が残っていたら再度クリア
  const remaining = await page.locator('.modal.show').count().catch(() => 0);
  if (remaining > 0) {
    await page.evaluate(() => {
      document.querySelectorAll('.modal.show').forEach(modal => {
        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
          const instance = bootstrap.Modal.getInstance(modal);
          if (instance) { instance.hide(); instance.dispose(); }
        }
        modal.classList.remove('show');
        modal.style.display = 'none';
      });
      document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
      document.body.classList.remove('modal-open');
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('padding-right');
    }).catch(() => {});
    await page.waitForTimeout(500);
  }
}

async function navigateToWalletsMenu(page) {
  // モーダルを強制クリア
  await dismissAllModals(page);

  // Settings 画面にいるか確認
  const currentSubtitle = await page.locator('#top-bar [name="subtitle"]').textContent().catch(() => '');
  if (currentSubtitle !== 'Settings') {
    // Settings 画面にいない場合のみ page.goto()（addInitScript による上書きリスクあり）
    await page.goto(settingsUrl());
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
  } else {
    // Settings 画面内ならパンくずで top に戻る
    const breadcrumbItems = await page.locator('.breadcrumb li').all();
    if (breadcrumbItems.length > 1) {
      const activeText = await page.locator('.breadcrumb li.active').textContent().catch(() => '');
      if (activeText !== 'top') {
        await page.locator('.breadcrumb li').filter({ hasText: 'top' }).first().click();
        await expect(page.locator('.breadcrumb li.active')).toHaveText('top');
      }
    }
  }

  await page.locator('[name="content-container"] ul.list-group [name="wallets"]').click();
  await expect(page.locator('.breadcrumb li.active')).toHaveText('wallets');
}

// ダウンロードディレクトリの準備
test.beforeAll(async () => {
  if (!fs.existsSync(TEST_DOWNLOAD_DIR)) {
    fs.mkdirSync(TEST_DOWNLOAD_DIR, { recursive: true });
  }
});

// テスト後のクリーンアップ
test.afterAll(async () => {
  if (fs.existsSync(TEST_DOWNLOAD_DIR)) {
    const files = fs.readdirSync(TEST_DOWNLOAD_DIR);
    files.forEach(file => {
      fs.unlinkSync(path.join(TEST_DOWNLOAD_DIR, file));
    });
    fs.rmdirSync(TEST_DOWNLOAD_DIR);
  }
});

let testWalletName = '';
let exportedFileName = '';
let exportedFilePath = '';
let originalWalletAddress = '';

test.describe('ウォレットライフサイクル統合テスト', () => {
  test('ウォレット新規作成テスト（実際に作成まで実行）', async ({ page }) => {
    testWalletName = `TestWallet_${Date.now()}`;

    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // New Wallet ボタンクリック
    await page.locator('[name="new_wallet"]').click();
    const createModal = page.locator('.modal.show');
    await expect(createModal).toBeVisible();
    await expect(createModal.locator('.modal-title')).toHaveText('ウォレットの新規作成');
    
    // ウォレット名入力
    await createModal.locator('input[name="name"]').fill(testWalletName);
    
    // 作成実行
    await createModal.locator('button[name="ok"]').click();
    
    // 成功ダイアログ（「作成しました」）の表示を待機
    await page.waitForSelector('.modal.show:has-text("作成しました")', { timeout: 15000 });
    await page.getByRole('button', { name: '確認' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    // ウォレット一覧で作成されたウォレットを確認
    await navigateToWalletsMenu(page);
    
    const walletItems = await page.locator('[name="content-container"] .list-group-item').all();
    let walletFound = false;
    
    for (const item of walletItems) {
      const itemText = await item.textContent();
      if (itemText && itemText.includes(testWalletName)) {
        walletFound = true;
        break;
      }
    }
    
    expect(walletFound).toBe(true);
  });

  test('Settings画面でのウォレット完全ライフサイクル：作成→エクスポート→削除→インポート', async ({ page, context }) => {
    testWalletName = `TestWallet_${Date.now()}`;
    
    await restoreWebStorage(page);
    
    // === 1. ウォレット新規作成 ===
    await navigateToDataMenu(page);
    
    // New Wallet ボタンクリック
    await page.locator('[name="new_wallet"]').click();
    const createModal = page.locator('.modal.show');
    await expect(createModal).toBeVisible();
    await expect(createModal.locator('.modal-title')).toHaveText('ウォレットの新規作成');
    
    // ウォレット名入力
    await createModal.locator('input[name="name"]').fill(testWalletName);
    
    // 作成実行
    await createModal.locator('button[name="ok"]').click();
    
    // 成功ダイアログ（「作成しました」）の表示を待機
    await page.waitForSelector('.modal.show:has-text("作成しました")', { timeout: 15000 });
    await page.getByRole('button', { name: '確認' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    // 作成したウォレットのアドレスを取得して保存
    await navigateToWalletsMenu(page);
    
    const createdWalletItems = await page.locator('[name="content-container"] .list-group-item').all();
    for (const item of createdWalletItems) {
      const itemText = await item.textContent();
      if (itemText && itemText.includes(testWalletName)) {
        // ウォレット一覧項目のテキストからアドレスを直接抽出
        // アドレス部分を抽出（通常はW#で始まる行に続く英数字）
        const addressMatch = itemText?.match(/W#\d+\s*([A-Za-z0-9]+)/);
        if (addressMatch) {
          originalWalletAddress = addressMatch[1];
          console.log(`作成時のウォレットアドレス: ${originalWalletAddress}`);
        } else {
          throw new Error(`作成したウォレット ${testWalletName} からアドレスを抽出できませんでした。テキスト: ${itemText}`);
        }
        break;
      }
    }
    
    expect(originalWalletAddress).toBeTruthy();

    // === 2. ウォレットエクスポート ===
    await navigateToWalletsMenu(page);
    
    // 作成したウォレットを探してクリック（エクスポート用）
    const exportWalletItems = await page.locator('[name="content-container"] .list-group-item').all();
    let exportWalletFound = false;
    
    for (const item of exportWalletItems) {
      const itemText = await item.textContent();
      if (itemText && itemText.includes(testWalletName)) {
        await item.click();
        exportWalletFound = true;
        break;
      }
    }
    
    expect(exportWalletFound).toBe(true);
    
    // Export ボタンクリック
    await page.locator('button[name="export"]').click();
    
    // エクスポートモーダルが表示されることを確認
    const exportModal = page.locator('.modal.show');
    await expect(exportModal).toBeVisible();
    await expect(exportModal.locator('.modal-title')).toHaveText('ウォレットをファイルにエキスポート');
    
    // パスワード入力（2つのフィールドに入力）
    const passwordInputs = exportModal.locator('input[type="password"]');
    await expect(passwordInputs).toHaveCount(2);
    
    await passwordInputs.nth(0).fill(TEST_CONFIG.TEST_PASSWORD);
    await passwordInputs.nth(1).fill(TEST_CONFIG.TEST_PASSWORD);
    
    // ダウンロード開始
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      exportModal.locator('button[name="ok"]').click()
    ]);
    
    // ダウンロードが成功していることを確認（フォールバックなし）
    exportedFileName = download.suggestedFilename();
    expect(exportedFileName).toBeTruthy(); // ファイル名が取得できない場合はテスト失敗
    exportedFilePath = path.join(TEST_DOWNLOAD_DIR, exportedFileName);
    
    // ファイルを保存
    await download.saveAs(exportedFilePath);
    
    // ファイルが実際に保存されたか確認
    expect(fs.existsSync(exportedFilePath)).toBe(true);

    // エクスポート後のモーダル（成功ダイアログ等）を待って閉じる
    // ダウンロード完了後にモーダルが遅延表示されるため、明示的に待機する
    try {
      await page.waitForSelector('.modal.show', { timeout: 5000 });
      // モーダルが表示されたら閉じる
      const confirmBtn = page.locator('.modal.show').getByRole('button', { name: '確認' });
      if (await confirmBtn.count() > 0) {
        await confirmBtn.click();
      } else {
        const anyBtn = page.locator('.modal.show .btn-primary, .modal.show .btn-secondary, .modal.show .btn-close, .modal.show [data-bs-dismiss="modal"]');
        if (await anyBtn.count() > 0) {
          await anyBtn.first().click();
        }
      }
      await page.waitForSelector('.modal.show', { state: 'detached', timeout: 5000 }).catch(() => {});
    } catch {
      // モーダルが表示されなければそのまま続行
    }
    await page.waitForTimeout(500);

    // モーダルが残っている場合は JS で強制クリア
    await dismissAllModals(page);

    // === 3. ウォレット削除 ===
    await navigateToWalletsMenu(page);
    
    // 作成したウォレットを探してクリック（削除用）
    const deleteWalletItems = await page.locator('[name="content-container"] .list-group-item').all();
    let deleteWalletFound = false;
    
    for (const item of deleteWalletItems) {
      const itemText = await item.textContent();
      if (itemText && itemText.includes(testWalletName)) {
        await item.click();
        deleteWalletFound = true;
        break;
      }
    }
    
    expect(deleteWalletFound).toBe(true);
    
    // Delete ボタンクリック
    await page.locator('button[name="delete"]').click();
    
    // 削除確認ダイアログが表示されることを確認
    const deleteModal = page.locator('.modal.show');
    await expect(deleteModal).toBeVisible();
    
    // 削除実行
    await deleteModal.locator('button[name="ok"]').click();
    
    // 削除成功ダイアログの表示を待機
    await page.waitForSelector('.modal.show:has-text("削除しました")', { timeout: 10000 });
    await page.getByRole('button', { name: '確認' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    // === 4. ウォレットインポート ===
    await navigateToDataMenu(page);
    
    // Import Wallet ボタンクリック
    await page.locator('[name="import_wallet"]').click();
    const importModal = page.locator('.modal.show');
    await expect(importModal).toBeVisible();
    await expect(importModal.locator('.modal-title')).toHaveText('ウォレットをインポート');
    
    // ファイル選択
    const fileInput = importModal.locator('input[name="file"]');
    await fileInput.setInputFiles(exportedFilePath);
    
    // パスワード入力
    const importPasswordInput = importModal.locator('input[type="password"]');
    await importPasswordInput.fill(TEST_CONFIG.TEST_PASSWORD);
    
    // インポート実行
    await importModal.locator('button[name="ok"]').click();
    
    // インポート成功ダイアログの表示を待機
    await page.waitForSelector('.modal.show:has-text("インポートしました")', { timeout: 10000 });
    await page.getByRole('button', { name: '確認' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    // === 5. インポートされたウォレットの確認 ===
    // インポート処理完了後、少し待機してからウォレット一覧を確認
    await page.waitForTimeout(2000);
    await navigateToWalletsMenu(page);
    
    // インポートされたウォレットが存在することを確認し、アドレスが一致することを確認
    const finalWalletItems = await page.locator('[name="content-container"] .list-group-item').all();
    let importedWalletFound = false;
    let importedWalletAddress = '';
    
    for (const item of finalWalletItems) {
      const itemText = await item.textContent();
      // タイムスタンプなしの基本名前で検索（インポート時に基本名前に戻される）
      if (itemText && itemText.includes('TestWallet')) {
        importedWalletFound = true;
        // ウォレット一覧項目のテキストからアドレスを直接抽出
        const addressMatch = itemText?.match(/W#\d+\s*([A-Za-z0-9]+)/);
        if (addressMatch) {
          importedWalletAddress = addressMatch[1];
          console.log(`インポート後のウォレットアドレス: ${importedWalletAddress}`);
        } else {
          throw new Error(`インポートしたウォレットからアドレスを抽出できませんでした。テキスト: ${itemText}`);
        }
        break;
      }
    }
    
    // インポートされたウォレットが見つからない場合は明確にエラー
    if (!importedWalletFound) {
      const allWalletTexts = [];
      for (const item of finalWalletItems) {
        allWalletTexts.push(await item.textContent());
      }
      throw new Error(`インポートしたウォレット 'TestWallet' が見つかりませんでした。現在のウォレット一覧: ${JSON.stringify(allWalletTexts)}`);
    }
    
    console.log(`アドレス一致確認: ${originalWalletAddress} === ${importedWalletAddress} => ${originalWalletAddress === importedWalletAddress}`);
    
    expect(importedWalletFound).toBe(true);
    expect(importedWalletAddress).toBeTruthy();
    expect(originalWalletAddress).toBeTruthy();
    expect(importedWalletAddress).toBe(originalWalletAddress);
  });

  test('ウォレット作成のバリデーション確認', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // New Wallet ボタンクリック
    await page.locator('[name="new_wallet"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    
    // 空入力でのバリデーション確認
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('入力してください')).toBeVisible();
    
    // モーダル閉じる
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('エクスポート機能のバリデーション確認', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // Export Data ボタンクリック
    await page.locator('[name="export_data"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    
    // ウォレット含める場合はパスワード必須の確認
    const includeWalletSwitch = modal.locator('input[name="incwal"]');
    const passwordInput = modal.locator('input[type="password"]').first();
    
    await expect(includeWalletSwitch).toBeChecked();
    await expect(passwordInput).toBeEnabled();
    
    // ウォレット含めない場合はパスワード無効化
    await includeWalletSwitch.click();
    await expect(passwordInput).toBeDisabled();
    
    // モーダル閉じる
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('インポート機能のバリデーション確認', async ({ page }) => {
    await restoreWebStorage(page);
    await navigateToDataMenu(page);
    
    // Import Wallet ボタンクリック
    await page.locator('[name="import_wallet"]').click();
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    
    // ファイル未選択でのバリデーション確認
    await modal.locator('button[name="ok"]').click();
    await expect(modal.getByText('ウォレットファイルを入力してください')).toBeVisible();
    
    // パスワードフィールドの存在確認
    const passwordInput = modal.locator('input[type="password"]');
    await expect(passwordInput).toBeVisible();
    
    // モーダル閉じる
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });
});