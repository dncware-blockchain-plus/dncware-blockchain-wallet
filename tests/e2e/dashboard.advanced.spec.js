// How to run: start the dev server via `npm run start`.
// Requires storage snapshot from initialize.smoke.spec.js.
// Focus: Dashboard advanced features - NFT modal, History tab, Chain selection, Wallet carousel.

import { test, expect } from '@playwright/test';
import { restoreWebStorage } from './helpers/storage-helper.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';

function dashboardUrl() {
  if (BASE_URL.includes('?')) return `${BASE_URL}&page=dashboard`;
  return `${BASE_URL}?page=dashboard`;
}

test.describe('Dashboard advanced features', () => {
  // 削除されたテスト: NFTモーダル表示テスト
  // dashboard.tokens.spec.js と重複するため削除

  test('History タブでトランザクション履歴の表示とフォーマット確認', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(dashboardUrl());
    
    // ウォレットロード待機
    await page.waitForLoadState('networkidle');
    await page.locator('[name^="wallet-"] span').first().waitFor({ timeout: 10000 });
    
    // History タブクリック
    await page.locator('button[data-bs-target="#history-pane"]').click();
    await expect(page.locator('#history-pane')).toHaveClass(/active/);
    
    // 履歴リスト表示確認
    const historyList = page.locator('#history-pane ul.list-group');
    await expect(historyList).toBeVisible();
    
    // 履歴項目が存在する場合のフォーマット確認
    const historyItems = page.locator('#history-pane .list-group-item');
    const itemCount = await historyItems.count();
    
    if (itemCount > 0) {
      const firstItem = historyItems.first();
      
      // 日時表示の確認
      const dateElement = firstItem.locator('.fs-7').first();
      await expect(dateElement).toBeVisible();
      
      // ステータス表示の確認（color属性付きfont要素）
      const statusElement = firstItem.locator('font[color]');
      if (await statusElement.count() > 0) {
        await expect(statusElement).toBeVisible();
      }
      
      // txno表示の確認
      const txnoElement = firstItem.locator('text=/txno:/');
      if (await txnoElement.count() > 0) {
        await expect(txnoElement).toBeVisible();
      }
      
      // Contract ID/name表示の確認
      const contractElement = firstItem.locator('.fw-bold');
      await expect(contractElement).toBeVisible();
    }
  });

  test('Dashboard上部のチェーンボタンクリックで接続先選択モーダル表示', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(dashboardUrl());
    
    // ウォレットロード待機
    await page.waitForLoadState('networkidle');
    
    // チェーンボタン（上部の緑色ボタン）をクリック
    const chainButton = page.locator('#top-bar button.btn-outline-success');
    await expect(chainButton).toBeVisible();
    await chainButton.click();
    
    // 接続先選択モーダルの表示確認
    const modal = page.locator('.modal.show');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('接続先の選択');
    
    // チェーンリスト表示確認
    const chainList = modal.locator('ul.list-group');
    await expect(chainList).toBeVisible();
    
    // リスト項目の確認
    const chainItems = modal.locator('.list-group-item');
    const itemCount = await chainItems.count();
    expect(itemCount).toBeGreaterThan(0);
    
    // 最初のチェーン項目の表示確認
    const firstChain = chainItems.first();
    await expect(firstChain.locator('.fw-bold')).toBeVisible(); // Chain name
    await expect(firstChain.locator('.fs-7')).toBeVisible(); // Chain URL
    
    // 閉じるボタンでモーダルを閉じる
    await modal.locator('.btn-close').click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('ウォレットカルーセルのナビゲーションと有効/無効スイッチ', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(dashboardUrl());
    
    // ウォレットロード待機
    await page.waitForLoadState('networkidle');
    
    // カルーセル表示確認
    const carousel = page.locator('#wallets_carousel');
    await expect(carousel).toBeVisible();
    await expect(carousel).not.toHaveClass(/d-none/);
    
    // アクティブなカルーセル項目確認
    const activeItem = carousel.locator('.carousel-item.active');
    await expect(activeItem).toBeVisible();
    
    // ウォレット名表示確認
    const walletName = activeItem.locator('.card-title');
    await expect(walletName).toBeVisible();
    
    // Address表示確認
    const addressDiv = activeItem.locator('text=/Address:/');
    await expect(addressDiv).toBeVisible();
    
    // 有効/無効スイッチ確認
    const enableSwitch = activeItem.locator('input[type="checkbox"][role="switch"]');
    await expect(enableSwitch).toBeVisible();
    
    // スイッチのON/OFF切り替えテスト
    const initialChecked = await enableSwitch.isChecked();
    await enableSwitch.click();
    const afterClick = await enableSwitch.isChecked();
    expect(afterClick).toBe(!initialChecked);
    
    // 次/前ボタンの存在確認（複数ウォレットがある場合）
    const nextButton = carousel.locator('.carousel-control-next');
    const prevButton = carousel.locator('.carousel-control-prev');
    await expect(nextButton).toBeAttached();
    await expect(prevButton).toBeAttached();
    
    // 複数ウォレットがある場合のナビゲーションテスト
    const carouselItems = carousel.locator('.carousel-item');
    const itemCount = await carouselItems.count();
    
    if (itemCount > 1) {
      // 次のウォレットに移動
      await nextButton.click();
      
      // カルーセル移動の待機
      await page.waitForTimeout(1000);
      
      // アクティブ項目が変わったことを確認
      const newActiveItem = carousel.locator('.carousel-item.active');
      await expect(newActiveItem).toBeVisible();
    }
  });

  test('Coinsタブの基本表示とプレースホルダー動作', async ({ page }) => {
    await restoreWebStorage(page);
    await page.goto(dashboardUrl());
    
    // ウォレットロード待機
    await page.waitForLoadState('networkidle');
    await page.locator('[name^="wallet-"] span').first().waitFor({ timeout: 10000 });
    
    // Coins タブ（デフォルトアクティブ）の確認
    const coinsPane = page.locator('#coins-pane');
    await expect(coinsPane).toHaveClass(/active/);
    
    // コインリスト表示確認
    const coinsList = coinsPane.locator('ul.list-group');
    await expect(coinsList).toBeAttached();
    
    // コイン項目が存在する場合の基本構造確認
    const coinItems = page.locator('#coins-pane .list-group-item');
    const itemCount = await coinItems.count();
    
    if (itemCount > 0) {
      const firstCoin = coinItems.first();
      
      // コイン名表示確認
      const coinName = firstCoin.locator('.fw-bold');
      await expect(coinName).toBeVisible();
      
      // 残高表示部分確認（プレースホルダーまたは実際の値）
      const balanceDiv = firstCoin.locator('[name^="coin-"]');
      await expect(balanceDiv).toBeVisible();
      
      // Contract ID表示確認
      const contractIdSpan = firstCoin.locator('.fw-light');
      await expect(contractIdSpan).toBeVisible();
    }
  });
});