// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

describe('KVS Concurrent Operations Tests', () => {
    let kvs;

    function random() {
        return String(Math.random()).slice(2, 9);
    }

    beforeAll(() => {
        // Clear storage before all tests
        global._local_store.clear();
        global._session_store.clear();
    });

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

    beforeEach(async () => {
        kvs = new KVS();
        await kvs.load('password', 'initialize');
    });

    describe('Concurrent Operations Simulation', () => {
        test('should handle complex concurrent operations correctly (exact original test recreation)', async () => {
            // This test recreates the exact scenario from test-kvs-concurrent.js
            // Log initial entry
            const logargs1 = ['value123', random()];
            await kvs.Log('api', logargs1); // index:1

            // Create multiple chains concurrently
            const chain1 = { name: 'a' + random(), url: 'https://' + random() };
            const chainTag1p = kvs.addChain(chain1);
            const chain2 = { name: 'b' + random(), url: 'https://' + random() };
            const chainTag2p = kvs.addChain(chain2);
            const chain3 = { name: 'c' + random(), url: 'https://' + random() };
            const chainTag3p = kvs.addChain(chain3, true);
            const chain4 = { name: 'd' + random(), url: 'https://' + random() };
            const chainTag4p = kvs.addChain(chain4, true);

            // Update chain2 data
            const chain2u = { name: 'b' + random(), url: 'https://' + random() };

            // Wait for all chain operations to complete
            const chainTag1 = await chainTag1p;
            const chainTag2 = await chainTag2p;
            const chainTag3 = await chainTag3p;
            const chainTag4 = await chainTag4p;

            // Perform concurrent operations on chains
            await Promise.all([
                kvs.updateChain(chainTag2, chain2u),
                kvs.deleteChain(chainTag3),
                kvs.selectChain(chainTag4),
            ]);

            // Test operations on deleted chain (chainTag3)
            await Promise.all([
                expectNoError(() => kvs.selectChain(chainTag3)),
                expectNoError(() => kvs.deleteChain(chainTag3)),
                expectNoError(() => kvs.updateChain(chainTag3, {})),
            ]);

            // Log second entry
            const logargs2 = ['xyz', random()];
            await kvs.Log('api', logargs2); // index: 8

            // Create wallets concurrently
            const wallet1 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
            const walletTag1p = kvs.addWallet(wallet1, true);
            const wallet2 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
            const walletTag2p = kvs.addWallet(wallet2, true);
            const wallet3 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
            const walletTag3p = kvs.addWallet(wallet3);

            // Delete wallet2 after creation
            const walletTag2 = await walletTag2p;
            kvs.deleteWallet(walletTag2);

            const wallet4 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
            const walletTag4p = kvs.addWallet(wallet4, true);
            const wallet5 = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };
            const walletTag5p = kvs.addWallet(wallet5, true);

            const walletTag4 = await walletTag4p;
            const wallet4u = { name: 'w' + random(), strgf: 'https://' + random(), address: 'e' + random(), type: 'local' };

            // Concurrent wallet operations
            await Promise.all([
                kvs.updateWallet(walletTag4, wallet4u),
                kvs.selectWallet(walletTag4),
            ]);

            // Test operations on deleted wallet (walletTag2)
            await Promise.all([
                expectNoError(() => kvs.selectWallet(walletTag2)),
                expectNoError(() => kvs.deleteWallet(walletTag2)),
                expectNoError(() => kvs.updateWallet(walletTag2, {})),
            ]);

            // Log third entry
            const logargs3 = ['aaa3', random()];
            await kvs.Log('api', logargs3); // index: 16

            // Create coins concurrently
            const coin1 = { chainTag: chainTag1, name: 'c' + random() };
            const coinTag1p = kvs.addCoin(coin1);
            const coin2 = { chainTag: chainTag2, name: 'c' + random() };
            const coinTag2p = kvs.addCoin(coin2);
            const coin3 = { chainTag: chainTag1, name: 'c' + random() };
            const coinTag3p = kvs.addCoin(coin3);
            const coin4 = { chainTag: chainTag2, name: 'c' + random() };
            const coinTag4p = kvs.addCoin(coin4);
            const coin5 = { chainTag: chainTag2, name: 'c' + random() };
            const coinTag5p = kvs.addCoin(coin5);

            const coinTag1 = await coinTag1p;
            const coinTag2 = await coinTag2p;
            const coinTag3 = await coinTag3p;
            const coinTag4 = await coinTag4p;
            const coinTag5 = await coinTag5p;

            // Delete and update coins
            await kvs.deleteCoin(coinTag2);
            const coin1u = { chainTag: chainTag1, name: 'c' + random() };
            await kvs.updateCoin(coinTag1, coin1u);

            // Test operations on deleted coin and invalid operations
            await Promise.all([
                expectNoError(() => kvs.deleteCoin(coinTag2)),
                expectNoError(() => kvs.updateCoin(coinTag2, {})),
                expectError('ASSERT', () => kvs.updateCoin(coinTag1, coin2)), // Invalid chain association
                expectNoError(() => kvs.deleteCoin(walletTag2)), // Should handle wrong type gracefully
            ]);

            // Log fourth entry
            const logargs4 = ['aaa4', random()];
            await kvs.Log('api', logargs4); // index:24

            // Create NFTs concurrently
            const nft1 = { chainTag: chainTag1, name: 'nft' + random() };
            const nftTag1p = kvs.addNFT(nft1);
            const nft2 = { chainTag: chainTag2, name: 'nft' + random() };
            const nftTag2p = kvs.addNFT(nft2);

            const nftTag1 = await nftTag1p;
            await kvs.deleteNFT(nftTag1);

            const nft3 = { chainTag: chainTag1, name: 'nft' + random() };
            const nftTag3p = kvs.addNFT(nft3);
            const nft4 = { chainTag: chainTag2, name: 'nft' + random() };
            const nftTag4p = kvs.addNFT(nft4);

            const nft2u = { chainTag: chainTag2, name: 'nft' + random() };
            const nftTag2 = await nftTag2p;
            await kvs.updateNFT(nftTag2, nft2u);

            // Test operations on deleted NFT and invalid operations
            await Promise.all([
                expectNoError(() => kvs.deleteNFT(nftTag1)),
                expectNoError(() => kvs.updateNFT(nftTag1, {})),
                expectError('ASSERT', () => kvs.updateNFT(nftTag2, nft1)), // Invalid chain association
                expectNoError(() => kvs.deleteNFT(chainTag1)), // Should handle wrong type gracefully
            ]);

            // Verification phase
            await verifyResults();

            async function verifyResults() {
                // Verify logs - structure is [type, index, timestamp, target, ...args]
                const logs = await kvs.getLogs();
                expect(logs.length).toBeGreaterThan(0);
                
                // Find API logs and sort by index
                const apiLogs = logs.filter(log => log[0] === 'api').sort((a, b) => a[1] - b[1]);
                expect(apiLogs.length).toBeGreaterThanOrEqual(4);
                
                // Verify our specific log entries exist
                const log1 = apiLogs.find(log => log.slice(4).join('') === logargs1.join(''));
                const log2 = apiLogs.find(log => log.slice(4).join('') === logargs2.join(''));
                const log3 = apiLogs.find(log => log.slice(4).join('') === logargs3.join(''));
                
                expect(log1).toBeDefined();
                expect(log2).toBeDefined();
                expect(log3).toBeDefined();

                // Verify chains (chainTag3 was deleted, chainTag4 selected)
                const chainList = await kvs.getChainList();
                expect(chainList.sort()).toEqual([chainTag4, chainTag2, chainTag1].sort());
                
                expect(await kvs.getChain(chainTag1)).toEqual(chain1);
                expect(await kvs.getChain(chainTag2)).toEqual(chain2u);
                expect(await kvs.getChain(chainTag3)).toBeNull();
                expect(await kvs.getChain(chainTag4)).toEqual(chain4);

                // Verify wallets (walletTag2 was deleted)  
                const walletList = await kvs.getWalletList();
                const walletTag1 = await walletTag1p;
                const walletTag3 = await walletTag3p;
                const walletTag5 = await walletTag5p;
                expect(walletList.sort()).toEqual([walletTag4, walletTag3, walletTag1, walletTag5].sort());
                
                expect(await kvs.getWallet(walletTag1)).toEqual(wallet1);
                expect(await kvs.getWallet(walletTag2)).toBeNull();
                expect(await kvs.getWallet(walletTag3)).toEqual(wallet3);
                expect(await kvs.getWallet(walletTag4)).toEqual(wallet4u);
                expect(await kvs.getWallet(walletTag5)).toEqual(wallet5);

                // Verify coins (coinTag2 was deleted)
                const coin1List = await kvs.getCoinList(chainTag1);
                expect(coin1List.sort()).toEqual([coinTag3, coinTag1].sort());
                
                const coin2List = await kvs.getCoinList(chainTag2);
                expect(coin2List.sort()).toEqual([coinTag5, coinTag4].sort());
                
                expect(await kvs.getCoin(coinTag1)).toEqual(coin1u);
                expect(await kvs.getCoin(coinTag2)).toBeNull();
                expect(await kvs.getCoin(coinTag3)).toEqual(coin3);
                expect(await kvs.getCoin(coinTag4)).toEqual(coin4);
                expect(await kvs.getCoin(coinTag5)).toEqual(coin5);

                // Verify NFTs (nftTag1 was deleted)
                const nftTag3 = await nftTag3p;
                const nftTag4 = await nftTag4p;
                
                const nft1List = await kvs.getNFTList(chainTag1);
                expect(nft1List.sort()).toEqual([nftTag3].sort());
                
                const nft2List = await kvs.getNFTList(chainTag2);
                expect(nft2List.sort()).toEqual([nftTag4, nftTag2].sort());
                
                expect(await kvs.getNFT(nftTag1)).toBeNull();
                expect(await kvs.getNFT(nftTag2)).toEqual(nft2u);
                expect(await kvs.getNFT(nftTag3)).toEqual(nft3);
                expect(await kvs.getNFT(nftTag4)).toEqual(nft4);
            }
        });

        test('should handle edge cases in concurrent operations', async () => {
            // Create a chain
            const chain1 = { name: 'test_chain', url: 'https://test.com' };
            const chainTag = await kvs.addChain(chain1);

            // Create and immediately delete items
            const wallet1 = { name: 'test_wallet', strgf: 'format', address: 'addr', type: 'local' };
            const walletTag = await kvs.addWallet(wallet1);
            
            // Perform operations in rapid succession
            await Promise.all([
                kvs.deleteWallet(walletTag),
                expectNoError(() => kvs.selectWallet(walletTag)),
                expectNoError(() => kvs.updateWallet(walletTag, {}))
            ]);

            // Verify wallet was deleted
            expect(await kvs.getWallet(walletTag)).toBeNull();
        });

        test('should maintain data integrity under concurrent modifications', async () => {
            // Create multiple chains
            const chains = [];
            const chainTags = [];
            
            for (let i = 0; i < 5; i++) {
                const chain = { name: `chain_${i}_${random()}`, url: `https://chain${i}.com` };
                chains.push(chain);
                chainTags.push(await kvs.addChain(chain));
            }

            // Perform concurrent updates
            const updatePromises = chainTags.map((chainTag, index) => {
                const updatedChain = { 
                    name: `updated_chain_${index}_${random()}`, 
                    url: `https://updated${index}.com` 
                };
                return kvs.updateChain(chainTag, updatedChain).then(() => updatedChain);
            });

            const updatedChains = await Promise.all(updatePromises);

            // Verify all updates were applied correctly
            for (let i = 0; i < chainTags.length; i++) {
                const retrievedChain = await kvs.getChain(chainTags[i]);
                expect(retrievedChain).toEqual(updatedChains[i]);
            }
        });
    });
});