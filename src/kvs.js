// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

const MAX_LOGS = 100;
const PREFIX = 'DBC+WAL-';
const EXPIRY = 24 * 3600 * 1000;

function lsDelete(ls, name) {
    assert.isString(name);
    ls.removeItem(PREFIX + name);
}

function lsSet(ls, name, value) {
    assert.isString(name);
    assert.isString(value);
    ls.setItem(PREFIX + name, value);
}

function lsGet(ls, name) {
    assert.isString(name);
    var value = ls.getItem(PREFIX + name);
    return value;
}

function KVS0() {
    var _key;
    Object.assign(this, { load, connect, Log, getLogs, getChainList, getChain, addChain, updateChain, deleteChain, selectChain, getWalletList, getWallet, addWallet, updateWallet, deleteWallet, selectWallet, getCoinList, getCoin, addCoin, updateCoin, deleteCoin, getNFTList, getNFT, addNFT, updateNFT, deleteNFT, getSettings, setSettings, });

    async function load(password, mode) {
        assert.isString(password);
        assert.isString(mode);
        if (mode === 'initialize') {
            var rawkey = await getRandomBytes(32);
            _key = await importAESKey(rawkey);
            localStorage.clear();
            sessionStorage.clear();
        } else if (mode === 'change password') {
            assert(_key);
            var rawkey = await exportAESKey(_key);
        } else if (mode === 'open') {
            var enckey = lsGet(localStorage, 'enckey');
            if (!enckey) throw 'not initialized';
            var a = JSON.parse(enckey);
            var salt = decodeBase64(a[0]);
            var codedkey = decodeBase64(a[1]);
            var passcode = await getBytesByPBKDF2(password, salt, 32);
            try {
                var rawkey = await decryptAES(await importAESKey(passcode), codedkey);
            } catch (err) {
                throw 'invalid password';
            }
            _key = await importAESKey(rawkey);
            sessionStorage.clear();
        }
        var salt = await getRandomBytes(16);
        var passcode = await getBytesByPBKDF2(password, salt, 32);
        var codedkey = await encryptAES(await importAESKey(passcode), rawkey);
        lsSet(localStorage, 'enckey', JSON.stringify([encodeBase64(salt), encodeBase64(codedkey)]));
        lsSet(sessionStorage, 'session', JSON.stringify([encodeBase64(passcode), Date.now() + EXPIRY]));
    }

    async function connect() {
        var enckey = lsGet(localStorage, 'enckey');
        if (!enckey) throw 'not initialized';
        var a = JSON.parse(enckey);
        var codedkey = decodeBase64(a[1]);
        try {
            var session = lsGet(sessionStorage, 'session');
            if (!session) throw 'session not found';
            var a = JSON.parse(session);
            var passcode = decodeBase64(a[0]);
            var expiry = +a[1];
            if (!(Date.now() < expiry)) throw 'session expired';
            var rawkey = await decryptAES(await importAESKey(passcode), codedkey);
        } catch (err) {
            if (typeof err === 'string') throw err;
            throw 'session invalid';
        }
        _key = await importAESKey(rawkey);
    }

    async function encSet(name, v) {
        assert.isString(name);
        assert.isString(v);
        var plain = encodeUTF8(v);
        var coded = await encryptAES(_key, plain);
        lsSet(localStorage, name, encodeBase64(coded));
    }

    async function encGet(name) {
        assert.isString(name);
        var raw = lsGet(localStorage, name);
        if (raw == null) return null;
        try {
            var coded = decodeBase64(raw);
            var plain = await decryptAES(_key, coded);
            var v = decodeUTF8(plain);
        } catch (err) {
            return null;
        }
        return v;
    }

    async function setObj(name, obj) {
        assert.isString(name);
        await encSet(name, JSON.stringify(obj));
    }

    async function getObj(name) {
        assert.isString(name);
        var v = await encGet(name);
        if (v == null) return null;
        var obj = JSON.parse(v);
        return obj;
    }

    async function getNextTag() {
        var tag = +await encGet('kvs_ctag');
        if (!Number.isSafeInteger(tag) || tag <= 1000) tag = 1000;
        await encSet('kvs_ctag', String(tag + 1));
        return tag;
    }

    async function Log(type, args, tgt) {
        assert.equal(type === 'api' || type === 'config', true);
        assert.isArray(args);
        var i = +await encGet('log_index');
        if (!Number.isSafeInteger(i) || i <= 0) i = 1;
        await encSet('log_index', String(i + 1));
        var j = +await encGet('log_index:' + type);
        if (!Number.isSafeInteger(j) || j <= 0) j = 1;
        await encSet('log_index:' + type, String(j + 1));
        await setObj('log:' + type + (j % MAX_LOGS), [i, Date.now(), tgt, ...args]);
    }

    async function getLogs() {
        var records = [];
        for (var type of ['api', 'config']) {
            for (var j = 0; j < MAX_LOGS; j++) {
                var r = await getObj('log:' + type + j);
                if (!r) continue;
                r.unshift(type);
                records.push(r);
            }
        }
        records.sort((x, y) => (y[1] - x[1]));
        return records;
    }

    async function getChainList() {
        return await getObj('chains') || [];
    }

    async function getChain(tag) {
        assert.isSafeInteger(tag);
        return await getObj('chain' + tag);
    }

    async function addChain(prof, toTail) {
        var tag = await getNextTag();
        await setObj('chain' + tag, prof);
        var list = await getChainList();
        if (toTail) {
            list.push(tag);
        } else {
            list.unshift(tag);
        }
        await setObj('chains', list);
        await Log('config', ['Add Chain C#' + tag, prof.name]);
        return tag;
    }

    async function updateChain(tag, prof) {
        if (!await getChain(tag)) return;
        await setObj('chain' + tag, prof);
        await Log('config', ['Update Chain C#' + tag, prof.name]);
    }

    async function deleteChain(tag) {
        var list = await getChainList();
        var i = list.indexOf(tag);
        if (i < 0) return;
        list.splice(i, 1);
        await setObj('chains', list);
        var prof = await getChain(tag);
        lsDelete(localStorage, 'chain' + tag);
        await Log('config', ['Delete Chain C#' + tag, prof.name]);
    }

    async function selectChain(tag) {
        var list = await getChainList();
        var i = list.indexOf(tag);
        if (i < 0) return;
        list.splice(i, 1);
        list.unshift(tag);
        await setObj('chains', list);
    }

    async function getWalletList() {
        return await getObj('wallets') || [];
    }

    async function getWallet(tag) {
        assert.isSafeInteger(tag);
        return await getObj('wallet' + tag);
    }

    async function addWallet(prof, toTail) {
        var tag = await getNextTag();
        await setObj('wallet' + tag, prof);
        var list = await getWalletList();
        if (toTail) {
            list.push(tag);
        } else {
            list.unshift(tag);
        }
        await setObj('wallets', list);
        await Log('config', ['Add Wallet W#' + tag, prof.name]);
        return tag;
    }

    async function updateWallet(tag, prof) {
        if (!await getWallet(tag)) return;
        await setObj('wallet' + tag, prof);
        await Log('config', ['Update Wallet W#' + tag, prof.name]);
    }

    async function deleteWallet(tag) {
        var list = await getWalletList();
        var i = list.indexOf(tag);
        if (i < 0) return;
        list.splice(i, 1);
        await setObj('wallets', list);
        var prof = await getWallet(tag);
        lsDelete(localStorage, 'wallet' + tag);
        await Log('config', ['Delete Wallet W#' + tag, prof.name]);
    }

    async function selectWallet(tag) {
        var list = await getWalletList();
        var i = list.indexOf(tag);
        if (i <= 0) return;
        list = [...list.slice(i), ...list.slice(0, i)];
        await setObj('wallets', list);
    }

    async function getCoinList(chainTag) {
        return await getObj('coins' + chainTag) || [];
    }

    async function getCoin(tag) {
        assert.isSafeInteger(tag);
        return await getObj('coin' + tag);
    }

    async function addCoin(prof, toTail) {
        var { chainTag } = prof;
        if (!await getChain(chainTag)) return;
        var tag = await getNextTag();
        await setObj('coin' + tag, prof);
        var list = await getCoinList(chainTag);
        if (toTail) {
            list.push(tag);
        } else {
            list.unshift(tag);
        }
        await setObj('coins' + chainTag, list);
        await Log('config', ['Add Coin T#' + tag, prof.name], 'C#' + chainTag);
        return tag;
    }

    async function updateCoin(tag, newprof) {
        var prof = await getCoin(tag);
        if (!prof) return;
        var { chainTag } = prof;
        assert.equal(newprof.chainTag, chainTag);
        await setObj('coin' + tag, newprof);
        await Log('config', ['Update Coin T#' + tag, newprof.name], 'C#' + chainTag);
    }

    async function deleteCoin(tag) {
        var prof = await getCoin(tag);
        if (!prof) return;
        var { chainTag } = prof;
        var list = await getCoinList(chainTag);
        var i = list.indexOf(tag);
        if (i < 0) return;
        list.splice(i, 1);
        await setObj('coins' + chainTag, list);
        lsDelete(localStorage, 'coin' + tag);
        await Log('config', ['Delete Coin T#' + tag, prof.name], 'C#' + chainTag);
    }

    async function getNFTList(chainTag) {
        return await getObj('nfts' + chainTag) || [];
    }

    async function getNFT(tag) {
        assert.isSafeInteger(tag);
        return await getObj('nft' + tag);
    }

    async function addNFT(prof, toTail) {
        var { chainTag } = prof;
        if (!await getChain(chainTag)) return;
        var tag = await getNextTag();
        await setObj('nft' + tag, prof);
        var list = await getNFTList(chainTag);
        if (toTail) {
            list.push(tag);
        } else {
            list.unshift(tag);
        }
        await setObj('nfts' + chainTag, list);
        await Log('config', ['Add NFT T#' + tag, prof.name], 'C#' + chainTag);
        return tag;
    }

    async function updateNFT(tag, newprof) {
        var prof = await getNFT(tag);
        if (!prof) return;
        var { chainTag } = prof;
        assert.equal(newprof.chainTag, chainTag);
        await setObj('nft' + tag, newprof);
        await Log('config', ['Update NFT T#' + tag, newprof.name], 'C#' + chainTag);
    }

    async function deleteNFT(tag) {
        var prof = await getNFT(tag);
        if (!prof) return;
        var { chainTag } = prof;
        var list = await getNFTList(chainTag);
        var i = list.indexOf(tag);
        if (i < 0) return;
        list.splice(i, 1);
        await setObj('nfts' + chainTag, list);
        lsDelete(localStorage, 'nft' + tag);
        await Log('config', ['Delete NFT T#' + tag, prof.name], 'C#' + chainTag);
    }

    async function getSettings(name) {
        return await getObj('settings:' + name);
    }

    async function setSettings(name, value) {
        await setObj('settings:' + name, value);
        await Log('config', [`Set '${name}'`, value]);
    }
}

function KVS() {
    var kvs = new KVS0();
    var locked = false;
    var promise;
    for (let m of ['load', 'connect', 'Log', 'getLogs', 'getChainList', 'getChain', 'addChain', 'updateChain', 'deleteChain', 'selectChain', 'getWalletList', 'getWallet', 'addWallet', 'updateWallet', 'deleteWallet', 'selectWallet', 'getCoinList', 'getCoin', 'addCoin', 'updateCoin', 'deleteCoin', 'getNFTList', 'getNFT', 'addNFT', 'updateNFT', 'deleteNFT', 'getSettings', 'setSettings']) {
        this[m] = async function() {
            while (locked) await promise;
            assert.equal(locked, false);
            locked = true;
            var resolve;
            promise = new Promise(r => (resolve = r));
            promise.catch(() => 0);
            try {
                return await kvs[m].apply(kvs, [...arguments]);
            } finally {
                assert.equal(locked, true);
                locked = false;
                resolve();
            }
        };
    }
}

// Export functions for CommonJS (Node.js) environment (for Jest tests)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        KVS
    };
}
