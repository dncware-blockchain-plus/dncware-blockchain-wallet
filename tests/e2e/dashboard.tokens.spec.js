import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';

// ダッシュボードのトークン追加(+ ボタン)モーダルの入力バリデーションテスト
// 目的: plus_token フローの基本的なエラー処理 (空入力/形式不正) を検証しカバレッジ拡充

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

test.describe('Dashboard tokens add flow', () => {
  test('トークン追加モーダルのバリデーション (空入力/不正ID)', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(BASE_URL + '?page=dashboard');
  // Dashboard では subtitle は差し替えられるため検証せず

  // ウォレット情報のロード完了を待機 (wallet-XXXX 要素の placeholder が差し替わる)
  await page.waitForLoadState('networkidle');
  // いずれかの wallet-* span が表示されるまで待つ
  await page.locator('[name^="wallet-"] span').first().waitFor({ timeout: 10000 });

  // + ボタン押下でモーダル表示 (name="plus")
  await page.locator('[name="plus"]').click({ timeout: 5000 });
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    const input = modal.locator('input[name="cid"]');
    await expect(input).toBeVisible();

    // 1) 空入力で 次へ -> 「入力してください」
    await modal.locator('button[name="ok"]').click();
    await expect(modal.locator('.invalid-tooltip')).toHaveText(/入力してください/);

    // 2) 不正ID -> 「IDの形式が不正です」
    await input.fill('@@@');
    await modal.locator('button[name="ok"]').click();
    await expect(modal.locator('.invalid-tooltip')).toHaveText(/IDの形式が不正です/);

    // 中止ボタンで閉じる
    await modal.getByRole('button', { name: '中止' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });
});

