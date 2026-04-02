// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

describe('KVS (Key-Value Store) Tests - Complete Original Test Recreation', () => {
    let kvs;

    function random() {
        return String(Math.random()).slice(2, 9);
    }

    async function expectNoError(asyncFunction) {
        try {
            await asyncFunction();
        } catch (error) {
            throw new Error(`Expected no error, but got: ${error.message}`);
        }
    }

    async function expectError(expectedMessage, asyncFunction) {
        try {
            await asyncFunction();
            throw new Error('Expected error to be thrown, but none was thrown');
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : error;
            expect(errorMessage).toBe(expectedMessage);
        }
    }

    beforeAll(() => {
        // Clear storage before all tests
        global._local_store.clear();
        global._session_store.clear();
    });

    // Recreate the complex test scenario from the original test
    async function testLoad(kvs) {
        const logargs1 = ['value123', random()];
        await kvs.Log('api', logargs1); // index:1
        
        const chain1 = { name: 'a' + random(), url: 'https://' + random() };
        const chainTag1 = await kvs.addChain(chain1);
        const chain2 = { name: 'b' + random(), url: 'https://' + random() };
        const chainTag2 = await kvs.addChain(chain2);
        const chain3 = { name: 'c' + random(), url: 'https://' + random() };
        const chainTag3 = await kvs.addChain(chain3, true);
        const chain4 = { name: 'd' + random(), url: 'https://' + random() };
        const chainTag4 = await kvs.addChain(chain4, true);
        const chain2u = { name: 'b' + random(), url: 'https://' + random() };
        await kvs.updateChain(chainTag2, chain2u);
        await kvs.deleteChain(chainTag3);
        await kvs.selectChain(chainTag4);

        // chainTag3 already deleted
        await expectNoError(() => kvs.selectChain(chainTag3));
        await expectNoError(() => kvs.deleteChain(chainTag3));
        await expectNoError(() => kvs.updateChain(chainTag3, {}));

        const logargs2 = ['xyz', random()];
        await kvs.Log('api', logargs2); // index: 8
        const wallet1 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        const walletTag1 = await kvs.addWallet(wallet1, true);
        const wallet2 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        const walletTag2 = await kvs.addWallet(wallet2, true);
        const wallet3 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        const walletTag3 = await kvs.addWallet(wallet3);
        await kvs.deleteWallet(walletTag2);
        const wallet4 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        const walletTag4 = await kvs.addWallet(wallet4, true);
        const wallet4u = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        await kvs.updateWallet(walletTag4, wallet4u);
        await kvs.selectWallet(walletTag4);
        const wallet5 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
        const walletTag5 = await kvs.addWallet(wallet5, true);

        // walletTag2 already deleted
        await expectNoError(() => kvs.selectWallet(walletTag2));
        await expectNoError(() => kvs.deleteWallet(walletTag2));
        await expectNoError(() => kvs.updateWallet(walletTag2, {}));

        const logargs3 = ['aaa3', random()];
        await kvs.Log('api', logargs3); // index: 16
        const coin1 = { chainTag: chainTag1, name: 'c' + random() };
        const coinTag1 = await kvs.addCoin(coin1);
        const coin2 = { chainTag: chainTag2, name: 'c' + random() };
        const coinTag2 = await kvs.addCoin(coin2);
        const coin3 = { chainTag: chainTag1, name: 'c' + random() };
        const coinTag3 = await kvs.addCoin(coin3);
        const coin4 = { chainTag: chainTag2, name: 'c' + random() };
        const coinTag4 = await kvs.addCoin(coin4);
        await kvs.deleteCoin(coinTag2);
        const coin1u = { chainTag: chainTag1, name: 'c' + random() };
        await kvs.updateCoin(coinTag1, coin1u);
        const coin5 = { chainTag: chainTag2, name: 'c' + random() };
        const coinTag5 = await kvs.addCoin(coin5);

        // coinTag2 already deleted
        await expectNoError(() => kvs.deleteCoin(coinTag2));
        await expectNoError(() => kvs.updateCoin(coinTag2, {}));
        await expectError('ASSERT', () => kvs.updateCoin(coinTag1, coin2));
        await expectNoError(() => kvs.deleteCoin(walletTag2));

        const logargs4 = ['aaa4', random()];
        await kvs.Log('api', logargs4); // index:24
        const nft1 = { chainTag: chainTag1, name: 'nft' + random() };
        const nftTag1 = await kvs.addNFT(nft1);
        const nft2 = { chainTag: chainTag2, name: 'nft' + random() };
        const nftTag2 = await kvs.addNFT(nft2);
        await kvs.deleteNFT(nftTag1);
        const nft3 = { chainTag: chainTag1, name: 'nft' + random() };
        const nftTag3 = await kvs.addNFT(nft3);
        const nft4 = { chainTag: chainTag2, name: 'nft' + random() };
        const nftTag4 = await kvs.addNFT(nft4);
        const nft2u = { chainTag: chainTag2, name: 'nft' + random() };
        await kvs.updateNFT(nftTag2, nft2u);

        // nftTag1 already deleted
        await expectNoError(() => kvs.deleteNFT(nftTag1));
        await expectNoError(() => kvs.updateNFT(nftTag1, {}));
        await expectError('ASSERT', () => kvs.updateNFT(nftTag2, nft1));  
        await expectNoError(() => kvs.deleteNFT(chainTag1));

        return {
            logargs1, logargs2, logargs3, 
            chain1, chain2u, chain4, chainTag1, chainTag2, chainTag4,
            wallet1, wallet3, wallet4u, wallet5, walletTag1, walletTag3, walletTag4, walletTag5,
            coin1u, coin3, coin4, coin5, coinTag1, coinTag3, coinTag4, coinTag5,
            nft2u, nft3, nft4, nftTag2, nftTag3, nftTag4
        };
    }

    async function testVerify(kvs, testData) {
        const logs = await kvs.getLogs();
        expect(logs.length).toBe(30);
        
        // Find logs by type and sort by index
        const apiLogs = logs.filter(log => log[0] === 'api').sort((a, b) => a[1] - b[1]);
        expect(apiLogs[0].slice(4)).toEqual(testData.logargs1);
        expect(apiLogs[1].slice(4)).toEqual(testData.logargs2);  
        expect(apiLogs[2].slice(4)).toEqual(testData.logargs3);

        expect(await kvs.getChainList()).toEqual([testData.chainTag4, testData.chainTag2, testData.chainTag1]);
        expect(await kvs.getChain(testData.chainTag1)).toEqual(testData.chain1);
        expect(await kvs.getChain(testData.chainTag2)).toEqual(testData.chain2u);
        expect(await kvs.getChain(testData.chainTag4)).toEqual(testData.chain4);

        expect(await kvs.getWalletList()).toEqual([testData.walletTag4, testData.walletTag3, testData.walletTag1, testData.walletTag5]);
        expect(await kvs.getWallet(testData.walletTag1)).toEqual(testData.wallet1);
        expect(await kvs.getWallet(testData.walletTag3)).toEqual(testData.wallet3);
        expect(await kvs.getWallet(testData.walletTag4)).toEqual(testData.wallet4u);
        expect(await kvs.getWallet(testData.walletTag5)).toEqual(testData.wallet5);

        expect(await kvs.getCoinList(testData.chainTag1)).toEqual([testData.coinTag3, testData.coinTag1]);
        expect(await kvs.getCoinList(testData.chainTag2)).toEqual([testData.coinTag5, testData.coinTag4]);
        expect(await kvs.getCoin(testData.coinTag1)).toEqual(testData.coin1u);
        expect(await kvs.getCoin(testData.coinTag3)).toEqual(testData.coin3);
        expect(await kvs.getCoin(testData.coinTag4)).toEqual(testData.coin4);
        expect(await kvs.getCoin(testData.coinTag5)).toEqual(testData.coin5);

        expect(await kvs.getNFTList(testData.chainTag1)).toEqual([testData.nftTag3]);
        expect(await kvs.getNFTList(testData.chainTag2)).toEqual([testData.nftTag4, testData.nftTag2]);
        expect(await kvs.getNFT(testData.nftTag2)).toEqual(testData.nft2u);
        expect(await kvs.getNFT(testData.nftTag3)).toEqual(testData.nft3);
        expect(await kvs.getNFT(testData.nftTag4)).toEqual(testData.nft4);
    }

    describe('Complete Original Test Recreation', () => {
        test('should handle full KVS lifecycle with initialization, connect, and verification', async () => {
            kvs = new KVS();
            
            // 初期化
            await kvs.load('password', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // コネクト
            await kvs.connect();
            await testVerify(kvs, testData);
        });

        test('should handle session management', async () => {
            kvs = new KVS();
            
            // 初期化してテストデータ作成
            await kvs.load('password', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // 新しいセッション
            global._session_store = new Map();
            await expectError('session not found', () => kvs.connect());
            
            await kvs.load('password', 'open');
            await testVerify(kvs, testData);
            
            // セッションが生きたままログイン
            await kvs.load('password', 'open');
            await testVerify(kvs, testData);
        });

        test('should handle password change workflow', async () => {
            kvs = new KVS();
            
            // 初期化してテストデータ作成
            await kvs.load('password', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // パスワード変更後の動作
            await kvs.load('password2', 'change password');
            await testVerify(kvs, testData);
            await kvs.connect();
            await testVerify(kvs, testData);
            
            global._session_store = new Map();
            await expectError('session not found', () => kvs.connect());
            await expectError('invalid password', () => kvs.load('password', 'open'));
            await kvs.load('password2', 'open');
            await testVerify(kvs, testData);
        });

        test('should handle session conflicts', async () => {
            kvs = new KVS();
            
            // 初期化してテストデータ作成
            await kvs.load('password2', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // セッションの衝突
            const oldSession = global._session_store;
            global._session_store = new Map();
            await kvs.load('password2', 'open');
            await testVerify(kvs, testData);
            
            global._session_store = oldSession; // 古いセッションに戻す
            await expectError('session invalid', () => kvs.connect());
            await kvs.load('password2', 'open');
            await testVerify(kvs, testData);
        });

        test('should handle localStorage deletion scenarios', async () => {
            kvs = new KVS();
            
            // 初期化してテストデータ作成
            await kvs.load('password', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // ローカルストレージを削除後の動作
            global._local_store = new Map();
            await expectError('not initialized', () => kvs.connect());
            await expectError('not initialized', () => kvs.load('password', 'open'));
            
            await kvs.load('password', 'initialize');
            const newTestData = await testLoad(kvs);
            await testVerify(kvs, newTestData);
            await kvs.connect();
            await testVerify(kvs, newTestData);
            
            global._session_store = new Map();
            await expectError('session not found', () => kvs.connect());
            await kvs.load('password', 'open');
            await testVerify(kvs, newTestData);
        });

        test('should handle reinitialization without localStorage deletion', async () => {
            kvs = new KVS();
            
            // 初期化
            await kvs.load('password', 'initialize');
            const testData = await testLoad(kvs);
            await testVerify(kvs, testData);
            
            // ローカルストレージを削除しないで初期化後の動作
            await kvs.load('password', 'initialize');
            const newTestData = await testLoad(kvs);
            await testVerify(kvs, newTestData);
            await kvs.connect();
            await testVerify(kvs, newTestData);
            
            global._session_store = new Map();
            await expectError('session not found', () => kvs.connect());
            await kvs.load('password', 'open');
            await testVerify(kvs, newTestData);
        });
    });

    describe('Basic Operations Validation', () => {
        beforeEach(async () => {
            kvs = new KVS();
            await kvs.load('password', 'initialize');
        });

        test('should validate coin chainTag association during update', async () => {
            const chain1 = { name: 'chain1', url: 'https://chain1.com' };
            const chain2 = { name: 'chain2', url: 'https://chain2.com' };
            const chainTag1 = await kvs.addChain(chain1);
            const chainTag2 = await kvs.addChain(chain2);
            
            const coin1 = { chainTag: chainTag1, name: 'coin1' };
            const coinTag1 = await kvs.addCoin(coin1);
            
            const invalidCoin = { chainTag: chainTag2, name: 'invalid_coin' };
            await expectError('ASSERT', () => kvs.updateCoin(coinTag1, invalidCoin));
        });

        test('should validate NFT chainTag association during update', async () => {
            const chain1 = { name: 'chain1', url: 'https://chain1.com' };
            const chain2 = { name: 'chain2', url: 'https://chain2.com' };
            const chainTag1 = await kvs.addChain(chain1);
            const chainTag2 = await kvs.addChain(chain2);
            
            const nft1 = { chainTag: chainTag1, name: 'nft1' };
            const nftTag1 = await kvs.addNFT(nft1);
            
            const invalidNFT = { chainTag: chainTag2, name: 'invalid_nft' };
            await expectError('ASSERT', () => kvs.updateNFT(nftTag1, invalidNFT));
        });

        test('should not add coins to non-existent chains', async () => {
            const invalidCoin = { chainTag: 999, name: 'invalid_coin' };
            const result = await kvs.addCoin(invalidCoin);
            expect(result).toBeUndefined();
        });

        test('should not add NFTs to non-existent chains', async () => {
            const invalidNFT = { chainTag: 999, name: 'invalid_nft' };
            const result = await kvs.addNFT(invalidNFT);
            expect(result).toBeUndefined();
        });
    });
});