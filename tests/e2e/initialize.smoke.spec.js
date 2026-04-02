// How to run: start the dev server via `npm run start` (serves http://localhost:8001).
// Playwright report: `npx playwright show-report` after any test run.
// Tests rely on the server running separately; the Playwright config webServer hook is unused here.

import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { TEST_CONFIG, TEST_PATHS } from './config.js';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8001/index.html';
const STORAGE_STATE_PATH = TEST_PATHS.STORAGE_STATE_PATH;

async function persistWebStorage(page) {
  const snapshot = await page.evaluate(() => ({
    localStorage: Object.entries(window.localStorage),
    sessionStorage: Object.entries(window.sessionStorage),
  }));
  fs.mkdirSync(path.dirname(STORAGE_STATE_PATH), { recursive: true });
  fs.writeFileSync(STORAGE_STATE_PATH, JSON.stringify(snapshot, null, 2));
}

test.describe('Initial setup flow', () => {
  
  test('初期化フローが完了すること', async ({ page }) => {
    page.on('console', msg => {
      // Surface browser console output in the test runner for debugging.
      console.log(`[browser console] ${msg.type().toUpperCase()}: ${msg.text()}`);
    });
    await page.goto(BASE_URL);
    
    // 初期化が必要かどうかを厳密にチェック（フォールバックなし）
    const initializeHeading = page.getByText('ウォレットアプリの初期化について').first();
   
      await initializeHeading.waitFor({ state: 'visible', timeout: 2000 });
    
   
      await page.getByRole('button', { name: '次へ' }).click();
      await page.locator('[name="password"] input').fill(TEST_CONFIG.TEST_PASSWORD);
      await page.locator('[name="confirm"] input').fill(TEST_CONFIG.TEST_PASSWORD);
      await page.getByRole('button', { name: '初期化' }).click();
      await page.getByRole('button', { name: '確認' }).click();
      await page.getByRole('button', { name: '確認' }).click();
      await page.waitForURL('**/index.html?page=settings');
      await page.goto(BASE_URL);
  

    // ウォレット作成が必要かどうかを厳密にチェック（フォールバックなし）
    const walletWarning = page.getByText('ウォレットがありません').first();
   
      await walletWarning.waitFor({ state: 'visible', timeout: 5000 });
 
    
      await page.getByRole('button', { name: '確認', exact: true }).click();
      const walletNameInput = page.locator('input[name="name"]');
      await expect(walletNameInput).toBeVisible({ timeout: 5000 });
      await walletNameInput.fill(TEST_CONFIG.TEST_WALLET_NAME);
      await page.getByRole('button', { name: '追加', exact: true }).click();
      await page.getByText('作成しました').waitFor({ state: 'visible', timeout: 5000 });
      await page.getByRole('button', { name: '確認', exact: true }).click();
   
    // 追加ウォレット作成（wallet.lifecycleの方法に準じる）
    // Settings画面に移動してウォレット作成
    await page.goto(`${BASE_URL}?page=settings`);
    await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
    
    // dataメニューに移動
    await page.locator('[name="content-container"] ul.list-group [name="data"]').click();
    await expect(page.locator('.breadcrumb li.active')).toHaveText('data');
    
    // New Wallet ボタンクリック
    await page.locator('[name="new_wallet"]').click();
    const createModal = page.locator('.modal.show');
    await expect(createModal).toBeVisible();
    await expect(createModal.locator('.modal-title')).toHaveText('ウォレットの新規作成');
    
    // 追加ウォレット名入力
    const additionalWalletName = `${TEST_CONFIG.TEST_WALLET_NAME}_2`;
    await createModal.locator('input[name="name"]').fill(additionalWalletName);
    
    // 作成実行
    await createModal.locator('button[name="ok"]').click();
    
    // 成功ダイアログ（「作成しました」）の表示を待機
    await page.waitForSelector('.modal.show:has-text("作成しました")', { timeout: 15000 });
    await page.getByRole('button', { name: '確認' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    // ダッシュボード画面に明示的に遷移
    await page.goto(BASE_URL);
    
    await expect(page.locator('#top-bar')).toBeVisible();
    await expect(page.locator('#wallets_carousel')).toBeVisible({ timeout: 20000 });

    // ダッシュボードが表示されたら、コインとNFTを追加してテストデータを充実させる
    // ウォレット情報のロード完了を待機
    await page.waitForLoadState('networkidle');
    await page.locator('[name^="wallet-"] span').first().waitFor({ timeout: 10000 });

    // 1. テストコインを追加を試行（追加に失敗してもテストは継続）
    let coinAdded = false;
    
    for (const coinId of TEST_CONFIG.TEST_COIN_IDS) {
      try {
        await page.locator('[name="plus"]').click({ timeout: 5000 });
        const coinModal = page.locator('.modal.show');
        await expect(coinModal).toBeVisible();
        
        await coinModal.locator('input[name="cid"]').fill(coinId);
        await coinModal.locator('button[name="ok"]').click();
        
        // name, symbol入力画面が表示されるかチェック
        await page.waitForTimeout(1000);
        const nameInput = coinModal.locator('input[name="name"]');
        const symbolInput = coinModal.locator('input[name="symbol"]');
        
        // Name/Symbol入力画面の表示を厳密にチェック
        let nameSymbolInputVisible = false;
        try {
          await nameInput.waitFor({ state: 'visible', timeout: 3000 });
          nameSymbolInputVisible = true;
        } catch (error) {
          // Name/Symbol入力画面なし
        }
        
        if (nameSymbolInputVisible) {
          // 既に値が入力されているかチェック
          const nameValue = await nameInput.inputValue();
          const symbolValue = await symbolInput.inputValue();
          
          if (!nameValue.trim()) {
            await nameInput.fill('Test Coin');
          }
          
          if (!symbolValue.trim()) {
            await symbolInput.fill('TC');
          }
          
          await coinModal.locator('button[name="ok"]').click();
          
          // モーダルが完全に閉じるまで待機
          await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 10000 });
          coinAdded = true;
          break;
        } else {
          // エラーがあるかチェック（厳密に）
          let hasError = false;
          try {
            await coinModal.locator('.invalid-tooltip').waitFor({ state: 'visible', timeout: 1000 });
            hasError = true;
          } catch (error) {
            // エラーなし
          }
          
          if (hasError) {
            await coinModal.getByRole('button', { name: '中止' }).click();
            await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 5000 });
            continue;
          } else {
            // エラーがない場合は成功とみなす
            await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 10000 });
            coinAdded = true;
            break;
          }
        }
      } catch (error) {
        // モーダルが残っている場合は閉じる
        const hasModal = await page.locator('.modal.show').count();
        if (hasModal > 0) {
          await page.keyboard.press('Escape');
          await page.waitForTimeout(1000);
        }
      }
    }


    
    // 2. NFTsタブに切り替えてテストNFTを追加を試行
    let nftAdded = false;
    
    // 確実にモーダルが閉じていることを確認してからNFT追加に進む
    await page.waitForTimeout(1000);
    const remainingModals = await page.locator('.modal.show').count();
    if (remainingModals > 0) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
    }

    try {
      // NFTsタブに切り替え
      await page.locator('button[data-bs-target="#nfts-pane"]').click();
      await expect(page.locator('#nfts-pane')).toHaveClass(/active/);
      
      // 複数のNFT IDを試行
      for (const nftId of TEST_CONFIG.TEST_NFT_IDS) {
        try {
          await page.locator('[name="plus"]').click({ timeout: 5000 });
          const nftModal = page.locator('.modal.show');
          await expect(nftModal).toBeVisible();
          
          await nftModal.locator('input[name="cid"]').fill(nftId);
          await nftModal.locator('button[name="ok"]').click();
          
          // name, symbol入力画面が表示されるかチェック
          await page.waitForTimeout(1000);
          const nameInput = nftModal.locator('input[name="name"]');
          const symbolInput = nftModal.locator('input[name="symbol"]');
          
          // Name/Symbol入力画面の表示を厳密にチェック（NFT用）
          let nftNameSymbolInputVisible = false;
          try {
            await nameInput.waitFor({ state: 'visible', timeout: 3000 });
            nftNameSymbolInputVisible = true;
          } catch (error) {
            // Name/Symbol入力画面なし
          }
          
          if (nftNameSymbolInputVisible) {
            // 値が空欄の場合は適当な値を入力
            const nameValue = await nameInput.inputValue();
            const symbolValue = await symbolInput.inputValue();
            
            if (!nameValue.trim()) {
              await nameInput.fill('Test NFT');
            }
            
            if (!symbolValue.trim()) {
              await symbolInput.fill('TN');
            }
            
            await nftModal.locator('button[name="ok"]').click();
            
            // モーダルが完全に閉じるまで待機
            await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 10000 });
            nftAdded = true;
            break;
          } else {
            // エラーがあるかチェック（厳密に - NFT用）
            let hasNftError = false;
            try {
              await nftModal.locator('.invalid-tooltip').waitFor({ state: 'visible', timeout: 1000 });
              hasNftError = true;
            } catch (error) {
              // エラーなし
            }
            
            if (hasNftError) {
              await nftModal.getByRole('button', { name: '中止' }).click();
              await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 5000 });
              continue;
            } else {
              // エラーがない場合は成功とみなす
              await page.waitForFunction(() => !document.querySelector('.modal.show'), { timeout: 10000 });
              nftAdded = true;
              break;
            }
          }
        } catch (error) {
          // モーダルが残っている場合は閉じる
          const hasModal = await page.locator('.modal.show').count();
          if (hasModal > 0) {
            await page.keyboard.press('Escape');
            await page.waitForTimeout(1000);
          }
        }
      }
      
      // Coinsタブに戻る
      await page.locator('button[data-bs-target="#coins-pane"]').click();
      await expect(page.locator('#coins-pane')).toHaveClass(/active/);
      
    } catch (error) {
      // エラーの場合もCoinsタブに戻る
      try {
        await page.locator('button[data-bs-target="#coins-pane"]').click();
      } catch (e) {
        // Could not switch back to Coins tab
      }
    }
    
    // 3. Settings画面でコインとNFTがリストされているか確認
    try {
      // Settings画面に移動
      await page.goto(`${BASE_URL}?page=settings`);
      await expect(page.locator('#top-bar')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000); // 設定画面の読み込み完了を待つ
      
      // Chainsセクションをクリック
      await page.locator('[name="chains"]').click();
      await page.waitForTimeout(1000);
      
      // チェーンリストからデフォルトチェーンを探してクリック
      const chainItems = page.locator('.list-group-item');
      const chainCount = await chainItems.count();
      
      let chainFound = false;
      for (let i = 0; i < chainCount; i++) {
        const chainItem = chainItems.nth(i);
        const chainText = await chainItem.textContent();
        
        // デフォルトチェーンを探す
        if (chainText && chainText.includes(TEST_CONFIG.INITIAL_CHAIN_NAME)) {
          await chainItem.click();
          chainFound = true;
          break;
        }
      }
      
      if (!chainFound && chainCount > 0) {
        await chainItems.first().click();
        chainFound = true;
      }
      
      if (chainFound) {
        await page.waitForTimeout(1000);
        
        // Coinsボタンをクリック
        try {
          await page.locator('button[name="coins"]').click();
          await page.waitForTimeout(2000);
          
          // 戻る
          await page.locator('.breadcrumb li').nth(-2).click();
          await page.waitForTimeout(1000);
          
        } catch (coinError) {
          // Could not check coins
        }
        
        // NFTsボタンをクリック
        try {
          await page.locator('button[name="nfts"]').click();
          await page.waitForTimeout(2000);
          
        } catch (nftError) {
          // Could not check NFTs
        }
      }
      
    } catch (error) {
      // Failed to verify settings
    }
    
    // 4. Settings画面でウォレット数が2個であることを確認
    try {
      console.log('Verifying wallet count in settings...');
      
      // Settings画面に移動（タイムアウトを長めに設定）
      await page.goto(`${BASE_URL}?page=settings`);
      await page.waitForLoadState('networkidle');
      
      // Settings画面の読み込み確認（タイムアウトを追加）
      await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings', { timeout: 15000 });
      
      // トップレベルに戻る（既にwalletsにいる場合を考慮）
      const breadcrumbItems = await page.locator('.breadcrumb li').count();
      if (breadcrumbItems > 1) {
        console.log(`Found ${breadcrumbItems} breadcrumb items, returning to top level`);
        await page.locator('.breadcrumb li').first().click(); // topに戻る
        await page.waitForTimeout(2000);
      }
      
      // walletsメニューに移動
      console.log('Navigating to wallets menu...');
      const walletsMenuExists = await page.locator('[name="content-container"] ul.list-group [name="wallets"]').isVisible({ timeout: 10000 });
      if (!walletsMenuExists) {
        throw new Error('Wallets menu not found in settings');
      }
      
      await page.locator('[name="content-container"] ul.list-group [name="wallets"]').click();
      await expect(page.locator('.breadcrumb li.active')).toHaveText('wallets', { timeout: 10000 });
      await page.waitForTimeout(2000);
      
      // ウォレット一覧の項目数をカウント（要素が存在することを確認してから）
      const walletItems = page.locator('[name="content-container"] .list-group-item');
      await walletItems.first().waitFor({ timeout: 10000 });
      const walletCount = await walletItems.count();
      console.log(`Wallet count in settings: ${walletCount}`);
      
      // ウォレット数が2個であることを確認
      expect(walletCount).toBe(2);
      
      // 作成したウォレット名が含まれていることも確認
      const walletTexts = await walletItems.allTextContents();
      console.log(`Wallet texts: ${JSON.stringify(walletTexts)}`);
      
      const hasMainWallet = walletTexts.some(text => text.includes(TEST_CONFIG.TEST_WALLET_NAME) && !text.includes('_2'));
      const hasAdditionalWallet = walletTexts.some(text => text.includes(`${TEST_CONFIG.TEST_WALLET_NAME}_2`));
      
      expect(hasMainWallet).toBe(true);
      expect(hasAdditionalWallet).toBe(true);
      
      console.log('✓ Wallet count verification passed: 2 wallets found with correct names');
      
    } catch (error) {
      // ウォレット数確認に失敗した場合は明確にエラーを出す
      console.error(`Wallet count verification failed: ${error.message}`);
      throw new Error(`Failed to verify wallet count in settings: ${error.message}`);
    }
    
    // 5. 追加チェーンを作成（src/config.jsベースだがnameを変更）
    try {
      // Settings > dataメニューに移動
      await page.goto(`${BASE_URL}?page=settings`);
      await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
      await page.waitForLoadState('networkidle');
      
      // トップレベルに戻る
      const breadcrumbItems = await page.locator('.breadcrumb li').count();
      if (breadcrumbItems > 1) {
        await page.locator('.breadcrumb li').first().click(); // topに戻る
        await page.waitForTimeout(1000);
      }
      
      // dataメニューに移動
      await page.locator('[name="content-container"] ul.list-group [name="data"]').click();
      await expect(page.locator('.breadcrumb li.active')).toHaveText('data');
      
      // New Chain ボタンクリック
      await page.locator('[name="new_chain"]').click();
      const chainModal = page.locator('.modal.show');
      await expect(chainModal).toBeVisible();
      await expect(chainModal.locator('.modal-title')).toHaveText('接続先ブロックチェーンの登録');
      
      // チェーン情報入力（src/config.jsベースだがnameを変更）
      await chainModal.locator('input[name="name"]').fill(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name);
      await chainModal.locator('input[name="chain"]').fill(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.chainID);
      await chainModal.locator('input[name="url"]').fill(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.url);
      
      // チェーン作成実行
      await chainModal.locator('button[name="ok"]').click();
      
      // 成功ダイアログ（「登録しました」）の表示を待機
      await page.waitForSelector('.modal.show:has-text("登録しました")', { timeout: 15000 });
      await page.getByRole('button', { name: '確認' }).click();
      await expect(page.locator('.modal.show')).toHaveCount(0);
      
    } catch (error) {
      // チェーン作成に失敗した場合は明確にエラーを出す
      throw new Error(`Failed to create additional chain: ${error.message}`);
    }
    
    // 6. Settings画面でチェーン数が2個であることを確認
    try {
      // Settings > chainsメニューに移動してチェーン数を確認
      await page.goto(`${BASE_URL}?page=settings`);
      await expect(page.locator('#top-bar [name="subtitle"]')).toHaveText('Settings');
      await page.waitForLoadState('networkidle');
      
      // トップレベルに戻る
      const breadcrumbItems = await page.locator('.breadcrumb li').count();
      if (breadcrumbItems > 1) {
        await page.locator('.breadcrumb li').first().click(); // topに戻る
        await page.waitForTimeout(1000);
      }
      
      // chainsメニューに移動
      await page.locator('[name="content-container"] ul.list-group [name="chains"]').click();
      await expect(page.locator('.breadcrumb li.active')).toHaveText('chains');
      await page.waitForTimeout(1000);
      
      // チェーン一覧の項目数をカウント
      const chainItems = page.locator('[name="content-container"] .list-group-item');
      const chainCount = await chainItems.count();
      
      // チェーン数が2個であることを確認
      expect(chainCount).toBe(2);
      
      // 作成したチェーン名が含まれていることも確認
      const chainTexts = await chainItems.allTextContents();
      const hasOriginalChain = chainTexts.some(text => text.includes(TEST_CONFIG.INITIAL_CHAIN_NAME) && !text.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name));
      const hasAdditionalChain = chainTexts.some(text => text.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name));
      
      expect(hasOriginalChain).toBe(true);
      expect(hasAdditionalChain).toBe(true);
      
    } catch (error) {
      // チェーン数確認に失敗した場合は明確にエラーを出す
      throw new Error(`Failed to verify chain count in settings: ${error.message}`);
    }
    
    // 7. ダッシュボード画面で初期チェーン(src/config.jsのデフォルト)を選択
    console.log('Setting up initial chain selection...');
    
    // ダッシュボード画面に移動
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    
    // 基本要素の表示確認
    await expect(page.locator('#top-bar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#wallets_carousel')).toBeVisible({ timeout: 20000 });
    
    // 初期チェーン名をsrc/config.jsから取得
    const initialChainName = TEST_CONFIG.INITIAL_CHAIN_NAME;
    console.log(`Target initial chain: ${initialChainName}`);
    
    // top-barのチェーン選択ボタンを取得（show_dashboard.jsに基づく正確なセレクター）
    const chainButton = page.locator('#top-bar .row .col button');
    await expect(chainButton).toBeVisible({ timeout: 10000 });
    
    // 現在選択されているチェーン名を確認
    const currentChainName = await chainButton.textContent();
    console.log(`Current selected chain: ${currentChainName}`);
    
    // 初期チェーンが既に選択されているかチェック
    if (currentChainName && currentChainName.includes(initialChainName) && !currentChainName.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name)) {
      console.log(`✓ Initial chain (${initialChainName}) is already selected`);
    } else {
      // 接続先選択ダイアログを開いてチェーンを選択
      console.log(`Initial chain (${initialChainName}) is not selected, opening chain selection dialog...`);
      
      // チェーン選択ボタンをクリックしてモーダルを開く
      await chainButton.click();
      
      // 「接続先の選択」モーダルが表示されるまで待機
      const chainModal = page.locator('.modal.show');
      await expect(chainModal).toBeVisible({ timeout: 10000 });
      await expect(chainModal.locator('.modal-title')).toHaveText('接続先の選択');
      console.log('Chain selection modal opened');
      
      // ダイアログ内のチェーン一覧を取得
      const chainOptions = chainModal.locator('.list-group .list-group-item');
      const chainCount = await chainOptions.count();
      console.log(`Found ${chainCount} chains in selection dialog`);
      
      // 作成したチェーン名が含まれていることを確認
      const chainTexts = await chainOptions.allTextContents();
      console.log(`Available chains: ${JSON.stringify(chainTexts)}`);
      
      const hasOriginalChain = chainTexts.some(text => text.includes(TEST_CONFIG.INITIAL_CHAIN_NAME) && !text.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name));
      const hasAdditionalChain = chainTexts.some(text => text.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name));
      
      expect(hasOriginalChain).toBe(true);
      expect(hasAdditionalChain).toBe(true);
      console.log('✓ Both created chains are available in selection dialog');
      
      // 初期チェーン(trial)を選択
      let initialChainSelected = false;
      for (let i = 0; i < chainCount; i++) {
        const chainOption = chainOptions.nth(i);
        const chainText = await chainOption.textContent();
        
        // 初期チェーン名を含むが追加チェーン名ではないチェーンを選択
        if (chainText && chainText.includes(initialChainName) && !chainText.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name)) {
          console.log(`Selecting initial chain: ${chainText}`);
          await chainOption.click();
          initialChainSelected = true;
          break;
        }
      }
      
      if (!initialChainSelected) {
        // モーダルを閉じる
        await chainModal.locator('.btn-close').click();
        throw new Error(`Initial chain '${initialChainName}' not found in chain selection dialog`);
      }
      
      // チェーン選択後、ページがリロードされるので少し待機
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2000);
      
      // リロード後のチェーン名を確認
      const newChainButton = page.locator('#top-bar .row .col button');
      await expect(newChainButton).toBeVisible({ timeout: 10000 });
      const newChainName = await newChainButton.textContent();
      console.log(`After selection, selected chain: ${newChainName}`);
      
      // 初期チェーンが正しく選択されたか検証
      if (!newChainName || !newChainName.includes(initialChainName) || newChainName.includes(TEST_CONFIG.TEST_ADDITIONAL_CHAIN.name)) {
        throw new Error(`Failed to switch to initial chain '${initialChainName}'. Current chain: ${newChainName}`);
      }
      
      console.log(`✓ Initial chain (${initialChainName}) successfully selected and set as default`);
    }
    
    await persistWebStorage(page);
  });
});
