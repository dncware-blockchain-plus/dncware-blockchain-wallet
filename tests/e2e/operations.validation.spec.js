// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

/*
 * Playwright E2E Tests for DNCWARE Blockchain+ Wallet - Operations Input Validation
 * 
 * How to run:
 * - All tests: npx playwright test operations.validation.spec.js
 * - Specific test: npx playwright test operations.validation.spec.js -g "Transfer validation"
 * - UI mode: npx playwright test operations.validation.spec.js --ui
 * - Debug mode: npx playwright test operations.validation.spec.js --debug
 * 
 * Focus: Detailed input validation for Transfer, Call, and Proxy screens
 */

import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

// Transfer画面の入力バリデーションテスト
// - 必須項目チェック（送信時エラー）
// - 即時バリデーション（入力時エラー）
// - Coin/NFTモードの違いによるバリデーション動作
test.describe('Transfer screen input validation', () => {
  test.beforeEach(async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(`${BASE_URL}?page=transfer`);
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Transfer');
  });

  test('必須項目バリデーション - Chain未選択', async ({ page }) => {
    // Chain値を未選択状態（空文字列）に強制設定（テストセットアップでデフォルト値が設定されるため）
    const chainSelect = page.locator('select[name="chain"]');
    await chainSelect.evaluate(el => el.value = '');
    
    // Amount, Recipientは入力するが、Chainは未選択の状態
    await page.locator('input[name="amount"]').fill('100');
    await page.locator('input[name="receipient"]').fill('test-recipient-address');
    
    // 転送ボタンクリック時に、Chain必須項目バリデーションが動作することを確認
    await page.locator('button[name="ok"]').click();
    await page.waitForTimeout(500);
    
    // Chain未選択時に is-invalid クラスが付与されることを確認
    await expect(chainSelect).toHaveClass(/is-invalid/);
  });

  test('Amount必須項目バリデーション', async ({ page }) => {
    const tokenOptions = await page.locator('select[name="token"] option').count();
    
    // Tokenが選択可能な場合のみテスト実行
    if (tokenOptions > 0) {
      // Token, Recipientは入力するが、Amountは空のまま
      await page.locator('select[name="token"]').selectOption({ index: 0 });
      await page.locator('input[name="receipient"]').fill('test-recipient-address');
      
      // 転送ボタンクリック時に、Amount必須エラーが表示されるべき
      await page.locator('button[name="ok"]').click();
      await page.waitForTimeout(500);
      
      const amountInput = page.locator('input[name="amount"]');
      await expect(amountInput).toHaveClass(/is-invalid/);
      await expect(page.locator('div.form-floating:has(input[name="amount"]) .invalid-tooltip')).toContainText('入力してください');
    }
  });

  test('Receipient必須項目バリデーション', async ({ page }) => {
    const tokenOptions = await page.locator('select[name="token"] option').count();
    
    // Tokenが選択可能な場合のみテスト実行
    if (tokenOptions > 0) {
      // Token, Amountは入力するが、Recipientは空のまま
      await page.locator('select[name="token"]').selectOption({ index: 0 });
      await page.locator('input[name="amount"]').fill('100');
      
      // 転送ボタンクリック時に、Recipient必須エラーが表示されるべき
      await page.locator('button[name="ok"]').click();
      await page.waitForTimeout(500);
      
      const receipientInput = page.locator('input[name="receipient"]');
      await expect(receipientInput).toHaveClass(/is-invalid/);
      await expect(page.locator('div.form-floating:has(input[name="receipient"]) .invalid-tooltip')).toContainText('入力してください');
    }
  });

  test('Amount即時バリデーション - 無効な数値', async ({ page }) => {
    // Coinモードに設定（数値バリデーションが有効になる）
    await page.locator('[name="coin_or_nft"][value="Coin"]').check();
    
    // 数値以外の文字を入力すると、即座にバリデーションエラーが表示される
    const amountInput = page.locator('input[name="amount"]');
    await amountInput.fill('abc');
    
    await expect(amountInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.form-floating:has(input[name="amount"]) .invalid-tooltip')).toContainText('正の数値を入力してください');
  });

  test('Amount即時バリデーション - 範囲外の数値', async ({ page }) => {
    // Coinモードに設定（1以上の数値が必要）
    await page.locator('[name="coin_or_nft"][value="Coin"]').check();
    
    // 0を入力すると、即座に範囲エラーが表示される（1以上が必要）
    const amountInput = page.locator('input[name="amount"]');
    await amountInput.fill('0');
    
    await expect(amountInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.form-floating:has(input[name="amount"]) .invalid-tooltip')).toContainText('1以上の有効な数値を入力してください');
  });

  test('Amount即時バリデーション - NFTモードでは任意文字列許可', async ({ page }) => {
    // NFTモードに設定（TokenIDとして任意文字列が許可される）
    await page.locator('[name="coin_or_nft"][value="NFT"]').check();
    
    // NFTモードでは文字列も有効な入力として扱われ、バリデーションエラーが出ない
    const amountInput = page.locator('input[name="amount"]');
    await amountInput.fill('token_123');
    
    await expect(amountInput).not.toHaveClass(/is-invalid/);
  });


});

// Call画面の入力バリデーションテスト  
// - Contract ID形式チェック（即時・送信時）
// - JSON引数の形式チェック（即時・送信時）
// - 必須項目のバリデーション
test.describe('Call screen input validation', () => {
  test.beforeEach(async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(`${BASE_URL}?page=call`);
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('CallTX');
  });

  test('契約アドレス必須項目バリデーション', async ({ page }) => {
    // Argumentsは入力するが、Contract IDは空のまま
    await page.locator('textarea[name="args"]').fill('{"test": "value"}');
    
    // 実行ボタンクリック時に、Contract必須エラーが表示されるべき
    await page.locator('button[name="ok"]').click();
    
    const contractInput = page.locator('input[name="contract"]');
    await expect(contractInput).toHaveClass(/is-invalid/);
    await expect(page.locator('input[name="contract"] + label + .invalid-tooltip')).toContainText('入力してください');
  });

  test('引数(Args)のJSON形式バリデーション - 空文字は{}として扱われる', async ({ page }) => {
    // Contractのみ入力、Argsは空のまま（実装では空文字は'{}'として処理される）
    await page.locator('input[name="contract"]').fill('test-contract-address');
    
    // 実行ボタンクリック（この場合はJSONエラーにはならない）
    await page.locator('button[name="ok"]').click();
    
    // Args が空の場合は{}として処理されるため、バリデーションエラーは出ない
    // その代わり、契約アドレスの形式チェックが行われる
    const contractInput = page.locator('input[name="contract"]');
    await expect(contractInput).toHaveClass(/is-invalid/);
    await expect(page.locator('input[name="contract"] + label + .invalid-tooltip')).toContainText('形式が不正です');
  });

  test('JSON形式バリデーション - 不正なJSON', async ({ page }) => {
    await page.locator('input[name="contract"]').fill('test-contract');
    
    await page.locator('textarea[name="args"]').fill('{"invalid": json}');
    await page.locator('button[name="ok"]').click();
    
    const argsTextarea = page.locator('textarea[name="args"]');
    await expect(argsTextarea).toHaveClass(/is-invalid/);
    await expect(argsTextarea.locator('+ .invalid-tooltip')).toContainText('JSON形式で入力してください');
  });

  test('Contract即時バリデーション - 無効な形式', async ({ page }) => {
    // Contract IDとして無効な形式を入力すると、即座にバリデーションエラーが表示される
    const contractInput = page.locator('input[name="contract"]');
    await contractInput.fill('invalid-format');
    
    await expect(contractInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.form-floating:has(input[name="contract"]) .invalid-tooltip')).toContainText('形式が不正です');
  });

  test('Arguments即時バリデーション - 無効なJSON', async ({ page }) => {
    // 無効なJSON形式を入力すると、即座にバリデーションエラーが表示される
    const argsInput = page.locator('textarea[name="args"]');
    await argsInput.fill('{invalid json}');
    
    await expect(argsInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.position-relative:has(textarea[name="args"]) .invalid-tooltip')).toContainText('JSON形式で入力してください');
  });

  test('JSON形式バリデーション - 正常なJSON', async ({ page }) => {
    // 正しいコントラクトID形式を設定（c012345678形式）
    await page.locator('input[name="contract"]').fill('c012345678');
    
    // Args textarea に対して強制的にクラスをクリアしてから正常なJSONを入力
    const argsTextarea = page.locator('textarea[name="args"]');
    await argsTextarea.evaluate((el) => {
      // 明示的にis-invalidクラスを削除
      el.classList.remove('is-invalid');
      el.value = '';
    });
    
    // 正常なJSON形式を入力してinputイベントを発火
    await argsTextarea.fill('{"valid": "json", "number": 123}');
    
    // バリデーション処理の完了を待つ
    await page.waitForTimeout(300);
    
    // バリデーションエラーが表示されないことを確認
    await expect(argsTextarea).not.toHaveClass(/is-invalid/);
  });

  test('契約アドレスの最大文字数制限', async ({ page }) => {
    // 64文字制限をテスト
    const longContract = 'c'.repeat(65);
    await page.locator('input[name="contract"]').fill(longContract);
    
    // 実際の入力値が64文字に制限されることを確認
    const actualValue = await page.locator('input[name="contract"]').inputValue();
    expect(actualValue.length).toBe(64);
  });

  test('Read modeスイッチの表示と動作', async ({ page }) => {
    const readModeSwitch = page.locator('input[name="readmode"]');
    
    // 初期状態はチェック済み
    await expect(readModeSwitch).toBeChecked();
    
    // スイッチを切り替え
    await readModeSwitch.click();
    await expect(readModeSwitch).not.toBeChecked();
    
    // 再度切り替え
    await readModeSwitch.click();
    await expect(readModeSwitch).toBeChecked();
  });
});

// Proxy画面の入力バリデーションテスト
// - ウォレットアドレス形式チェック（即時・送信時）
// - アクセス権限JSON形式チェック（即時・送信時）
// - 日時入力の形式チェック（即時）
// - 必須項目のバリデーション
test.describe('Proxy screen input validation', () => {
  test.beforeEach(async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(`${BASE_URL}?page=proxy`);
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Proxy');
  });

  test('委託先(Trustee)必須項目バリデーション', async ({ page }) => {
    // Accessは入力するが、Trustee Addressは空のまま
    await page.locator('textarea[name="access"]').fill('{"read_tx": "unlimited"}');
    
    // 委託ボタンクリック時に、Trustee必須エラーが表示されるべき
    await page.locator('button[name="ok"]').click();
    
    const trusteeInput = page.locator('input[name="trustee"]');
    await expect(trusteeInput).toHaveClass(/is-invalid/);
    await expect(page.locator('input[name="trustee"] + label + .invalid-tooltip')).toContainText('入力してください');
  });

  test('Access必須項目バリデーション', async ({ page }) => {
    // Trusteeは入力し、Accessに無効なJSONを入力
    await page.locator('input[name="trustee"]').fill('test-trustee-address');
    await page.locator('textarea[name="access"]').fill('invalid json');
    await page.locator('button[name="ok"]').click();
    
    // Accessが無効なJSON形式の場合、バリデーションエラーになる
    const accessTextarea = page.locator('textarea[name="access"]');
    await expect(accessTextarea).toHaveClass(/is-invalid/);
  });

  test('Access JSON形式バリデーション', async ({ page }) => {
    await page.locator('input[name="trustee"]').fill('test-trustee');
    await page.locator('textarea[name="access"]').fill('{invalid json}');
    await page.locator('button[name="ok"]').click();
    
    const accessTextarea = page.locator('textarea[name="access"]');
    await expect(accessTextarea).toHaveClass(/is-invalid/);
    await expect(accessTextarea.locator('+ .invalid-tooltip')).toContainText('JSON形式で入力してください');
  });

  test('Trustee即時バリデーション - 無効なアドレス形式', async ({ page }) => {
    // 無効なアドレス形式を入力すると、即座にバリデーションエラーが表示される
    const trusteeInput = page.locator('input[name="trustee"]');
    await trusteeInput.fill('invalid-address');
    
    await expect(trusteeInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.form-floating:has(input[name="trustee"]) .invalid-tooltip')).toContainText('アドレスの形式が不正です');
  });

  test('Access即時バリデーション - 無効なJSON', async ({ page }) => {
    // 無効なJSON形式を入力すると、即座にバリデーションエラーが表示される
    const accessInput = page.locator('textarea[name="access"]');
    await accessInput.fill('{invalid: json}');
    
    await expect(accessInput).toHaveClass(/is-invalid/);
    await expect(accessInput.locator('+ .invalid-tooltip')).toContainText('JSON形式で入力してください');
  });

  test('Expiry即時バリデーション - 無効な日時', async ({ page }) => {
    // datetime-localフィールドは空文字の場合にバリデーションが動作しないので、
    // 実際にはブラウザレベルでバリデーションされる。
    // ここでは、JavaScriptレベルでのバリデーションが動作するかテスト
    const expiryInput = page.locator('input[name="expiry"]');
    
    // 一度有効な値を設定してからJavaScriptで無効な値に変更
    await expiryInput.fill('2025-12-31T23:59');
    await expiryInput.evaluate(el => {
      el.value = '99999-09-09T23:59';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    
    await expect(expiryInput).toHaveClass(/is-invalid/);
    await expect(page.locator('div.form-floating:has(input[name="expiry"]) .invalid-tooltip')).toContainText('有効な日時を入力してください');
  });

  test('委託先(Trustee)アドレスの最大文字数制限', async ({ page }) => {
    // 64文字制限をテスト
    const longTrustee = 't'.repeat(65);
    await page.locator('input[name="trustee"]').fill(longTrustee);
    
    // 実際の入力値が64文字に制限されることを確認
    const actualValue = await page.locator('input[name="trustee"]').inputValue();
    expect(actualValue.length).toBe(64);
  });

  test('正常なアクセス権限形式のバリデーション', async ({ page }) => {
    // 有効なtrusteeアドレス形式を設定
    await page.locator('input[name="trustee"]').fill('eQf3iQHHosDW72ZU5Pc6Dqr3t4gUPw');
    
    // フィールドをクリアしてから正常なaccess形式を入力
    const accessTextarea = page.locator('textarea[name="access"]');
    await accessTextarea.clear();
    
    // JavaScript で直接クラスをクリアして正常な JSON を設定
    await accessTextarea.evaluate((el) => {
      el.classList.remove('is-invalid');
      el.value = '{"read_tx": "unlimited", "write_tx": ["c011111111", "c011111112"]}';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    
    // バリデーション処理の完了を待つ
    await page.waitForTimeout(200);
    
    // バリデーションエラーが表示されないことを確認
    await expect(accessTextarea).not.toHaveClass(/is-invalid/);
  });

  test('QRスキャンボタンの表示確認', async ({ page }) => {
    // QRスキャンボタンが表示されることを確認
    const scanButton = page.locator('button[name="scan"]');
    await expect(scanButton).toBeVisible();
    // アイコンが含まれているかを確認
    await expect(scanButton.locator('i.bi-qr-code-scan')).toBeVisible();
  });

  test('各種スイッチオプションの表示と動作', async ({ page }) => {
    // Storage: Read Only
    const storageReadOnlySwitch = page.locator('input[name="storage_read_only"]');
    await expect(storageReadOnlySwitch).toBeVisible();
    await expect(storageReadOnlySwitch).not.toBeChecked();
    await storageReadOnlySwitch.click();
    await expect(storageReadOnlySwitch).toBeChecked();
    
    // Write-Tx-Once
    const writeTxOnceSwitch = page.locator('input[name="write_tx_once"]');
    await expect(writeTxOnceSwitch).toBeVisible();
    await expect(writeTxOnceSwitch).not.toBeChecked();
    await writeTxOnceSwitch.click();
    await expect(writeTxOnceSwitch).toBeChecked();
    
    // Multisig
    const multisigSwitch = page.locator('input[name="multisig"]');
    await expect(multisigSwitch).toBeVisible();
    await expect(multisigSwitch).not.toBeChecked();
    await multisigSwitch.click();
    await expect(multisigSwitch).toBeChecked();
  });

  test('日時入力フィールド(Expiry)の表示', async ({ page }) => {
    const expiryInput = page.locator('input[name="expiry"]');
    await expect(expiryInput).toBeVisible();
    await expect(expiryInput).toHaveAttribute('type', 'datetime-local');
  });
});