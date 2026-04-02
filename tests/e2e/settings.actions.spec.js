// How to run: start the dev server via `npm run start`.
// Requires storage snapshot from initialize.smoke.spec.js.
// Focus: Settings actions (edit chain/wallet, password change, logout) and log generation.

import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';
import { TEST_CONFIG } from './config.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

function settingsUrl() {
  if (BASE_URL.includes('?')) return `${BASE_URL}&page=settings`;
  return `${BASE_URL}?page=settings`;
}

async function openChainDetail(page) {
  await page.locator('[name="content-container"] ul.list-group [name="chains"]').click();
  await expect(page.locator('.breadcrumb li.active')).toHaveText('chains');
  await page.locator('[name="content-container"] .list-group-item').first().click();
  await expect(page.locator('.breadcrumb li.active')).toContainText('C#');
}

async function openWalletDetail(page) {
  await page.locator('[name="content-container"] ul.list-group [name="wallets"]').click();
  await expect(page.locator('.breadcrumb li.active')).toHaveText('wallets');
  await page.locator('[name="content-container"] .list-group-item').first().click();
  await expect(page.locator('.breadcrumb li.active')).toContainText('W#');
}

async function navigateSystemMenu(page) {
  await page.locator('.breadcrumb li', { hasText: 'top' }).first().click();
  await page.locator('[name="content-container"] ul.list-group [name="system"]').click();
  await expect(page.locator('.breadcrumb li.active')).toHaveText('system');
}

test.describe('Settings actions', () => {
  test('チェーン情報の更新が保存され再訪時に反映されること', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(settingsUrl());

    await openChainDetail(page);

    const nameInput = page.locator('[name="content-container"] form input[name="name"]');
    const urlInput = page.locator('[name="content-container"] form input[name="url"]');
    const oldName = await nameInput.inputValue();
    const oldUrl = await urlInput.inputValue();
    const newName = oldName + '-Edited';
    const newUrl = oldUrl.replace('https://', 'https://api.');

    await nameInput.fill(newName);
    await urlInput.fill(newUrl);
    await page.locator('[name="content-container"] button[name="save"]').click();
    await page.getByRole('button', { name: '確認' }).click();

    // Breadcrumb back to chain list
    await page.locator('.breadcrumb li', { hasText: 'chains' }).last().click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('chains');
    // Re-open first chain (could be updated one at index 0)
    await page.locator('[name="content-container"] .list-group-item').first().click();
    await expect(nameInput).toHaveValue(newName);
    await expect(urlInput).toHaveValue(newUrl);
  });

  test('ウォレット情報の更新が保存され再訪時に反映されること', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(settingsUrl());

    await openWalletDetail(page);

    const nameInput = page.locator('[name="content-container"] form input[name="name"]');
    const oldName = await nameInput.inputValue();
    const newName = oldName + '-Edited';
    await nameInput.fill(newName);
    await page.locator('[name="content-container"] button[name="save"]').click();
    await page.getByRole('button', { name: '確認' }).click();

    await page.locator('.breadcrumb li', { hasText: 'wallets' }).last().click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('wallets');
    await page.locator('[name="content-container"] .list-group-item').first().click();
    await expect(nameInput).toHaveValue(newName);
  });

  test('パスワード変更モーダルのバリデーションと成功遷移', async ({ page }) => {
    // セッションありの状態で設定画面へ
    await restoreWebStorage(page);
    await page.goto(settingsUrl());
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
    // System メニューへ直接遷移
    await page.locator('[name="content-container"] ul.list-group [name="system"]').click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('system');
    // パスワード変更項目クリック
    await page.locator('[name="password"]').click();

    const newPass = TEST_CONFIG.TEST_PASSWORD.replace('Init', 'New');
    const beforeSession = await page.evaluate(() => window.sessionStorage.getItem('DBC+WAL-session'));
    const passInput = page.locator('div[name="password"] input');
    const confirmInput = page.locator('div[name="confirm"] input');
    await expect(passInput).toBeVisible();

    // Mismatch validation
    await passInput.fill(newPass);
    await confirmInput.fill(newPass + 'X');
    await page.getByRole('button', { name: '変更' }).click();
    // Expect invalid tooltip shows (class .is-invalid on input)
    await expect(confirmInput).toHaveClass(/is-invalid/);

    // Correct confirmation (次のリロードでセッションを復元しないための initScript を追加)
    await page.addInitScript(() => { sessionStorage.clear(); });
    await confirmInput.fill(newPass);
    await page.getByRole('button', { name: '変更' }).click();
    // リロード後 Login 画面へ遷移しセッションが消える
    await page.waitForFunction(() => document.querySelector('#top-bar [name=subtitle]')?.textContent === 'Login');
    const afterSession = await page.evaluate(() => window.sessionStorage.getItem('DBC+WAL-session'));
    expect(beforeSession).not.toBeNull();
    expect(afterSession).toBeNull();
    await expect(page.locator('#bottom-bar')).toBeHidden();
  });

  test('System メニューでログアウトでき Login 画面へ遷移すること', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(settingsUrl());
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
    await page.locator('[name="content-container"] ul.list-group [name="system"]').click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('system');
    const beforeSession = await page.evaluate(() => window.sessionStorage.getItem('DBC+WAL-session'));
    await expect(page.locator('[name="logout"]')).toBeVisible();
    // 次のリロードでセッションを復元しないための initScript を追加
    await page.addInitScript(() => { sessionStorage.clear(); });
    await page.locator('[name="logout"]').click();
    await page.getByRole('button', { name: '確認' }).click();
    await page.waitForFunction(() => document.querySelector('#top-bar [name=subtitle]')?.textContent === 'Login');
    const afterSession = await page.evaluate(() => window.sessionStorage.getItem('DBC+WAL-session'));
    expect(beforeSession).not.toBeNull();
    expect(afterSession).toBeNull();
    await expect(page.locator('#bottom-bar')).toBeHidden();
  });

  test('System メニューの Logs に更新履歴が表示されること', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(settingsUrl());

    // Perform a quick wallet name edit to generate a log
    await openWalletDetail(page);
    const nameInput = page.locator('[name="content-container"] form input[name="name"]');
    const oldName = await nameInput.inputValue();
    await nameInput.fill(oldName + '-LogTest');
    await page.locator('[name="content-container"] button[name="save"]').click();
    await page.getByRole('button', { name: '確認' }).click();
    await page.locator('.breadcrumb li', { hasText: 'wallets' }).last().click();

    // Navigate to logs
    await navigateSystemMenu(page);
    await page.getByRole('heading', { name: 'Logs' }).click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('logs');

    const logsList = page.locator('[name="content-container"] ul.list-group');
    await expect(logsList).toBeVisible();
    await expect(logsList.getByText(/Update Wallet/)).toBeVisible();
  });
});
