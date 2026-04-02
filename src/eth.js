// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

var eth_providers;
var eth_addrs;

function get_provider_name(key) {
    if (typeof key === 'string') {
        key = eth_addrs.get(key);
    }
    var info = eth_providers.get(key);
    if (!info) return '';
    return info.name;
}

async function importPublicData_eth({ address }) {
    if ('0x' !== address.substring(0, 2)) throw new Error('unexpected wallet address');
    return api.decodeBase16(address.substring(2));
}

async function signSignature_eth({ address }, msg) {
    var provider = eth_addrs.get(address);
    if (!provider) throw new Error('provider not found');
    var modal = show_sign_dialog(get_provider_name(provider), msg);
    try {
        var data = await provider.request({ method: "personal_sign", params: [msg, address] });
    } finally {
        modal.hide();
    }
    if ('0x' !== data.substring(0, 2)) throw new Error('unexpected signature format');
    return api.decodeBase16(data.substring(2));
}

function show_sign_dialog(name, msg) {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">${name}で下記のメッセージに署名してください。</div>
<div class="modal-body text-break">${msg}</div>
</div>
</div>
</div>`);
    return show_modal(div);
}

async function handle_eth_wallets() {
    eth_providers = new Map();
    eth_addrs = new Map();
    window.addEventListener("eip6963:announceProvider", event => {
        var { info, provider } = event.detail;
        if (provider.isOneKey && info.name === 'MetaMask') return;
        eth_providers.set(provider, info);
    });
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    for (var [provider] of eth_providers) {
        var addrs = await connect_wallet_provider(provider);
        for (var a of addrs) {
            eth_addrs.set(a, provider);
        }
    }
    await load_eth_wallets();
    api.pluginExternalWalletModule('eth', { importPublicData_eth, signSignature_eth });
}

async function connect_wallet_provider(provider) {
    var name = get_provider_name(provider);
    if (lsGet(sessionStorage, 'connect-provider-' + name) === 'no') return [];
    try {
        var addrs = await provider.request({ method: 'eth_accounts', params: [] });
        if (addrs.length === 0) {
            var answer = await show_yesno_dialog(`ウォレットプロバイダー"${name}"に接続しますか？`);
            if (answer) lsSet(sessionStorage, 'connect-provider-' + name, answer);
            if (answer !== 'yes') return [];
            var addrs = await provider.request({ method: 'eth_requestAccounts', params: [] });
        }
        console.log(name, addrs);
        var ethers = await import("https://cdnjs.cloudflare.com/ajax/libs/ethers/6.15.0/ethers.min.js");
        api.setEthersModule(ethers);
        return addrs.map(a => ethers.getAddress(a));
    } catch (err) {
        console.error(err);
        return [] // ignore the error;
    }
}

async function load_eth_wallets() {
    var addrs = new Set(eth_addrs.keys());
    var list = await kvs.getWalletList();
    for (var tag of list) {
        var e = await kvs.getWallet(tag);
        if (addrs.has(e.address)) {
            addrs.delete(e.address);
            continue;
        }
        if (e.type === 'eth') {
            kvs.deleteWallet(tag);
        }
    }
    for (var address of addrs) {
        var name = `${get_provider_name(address)}-${address.slice(2, 7)}...${address.slice(-5)}`;
        var wf = await api.parseWalletFile(await api.createWalletFile('name', 'password', 'es'));
        var uw = await api.unlockWalletFile(wf, 'password');
        kvs.addWallet({ name, strgf: uw.stringified, address, type: 'eth' });
    }
}

async function login_eth_wallets({ address, uw, rpc }) {
    var name = get_provider_name(address);
    var uworig = await api.importSigningWallet('esth', { external: 'eth', address });
    var resp = await rpc.call(uw, 'c1query', { type: 'a_proxy' });
    if (resp.status === 'ok' && resp.value.origin === address && lsGet(sessionStorage, 'login' + address) === 'done') return true;
    if (!await show_confirm_dialog(`${name}でBC+にログインします`, { cancelable: true })) return false;
    await rpc.call(uw, 'c1cancelwallet');
    try {
        var resp = await rpc.call(uworig, 'c1walletproxy', { addr: uw.address, expiry: Date.now() + 86400000, access: { query: 'unlimited', read_tx: 'unlimited' } });
    } catch (err) {
        await show_confirm_dialog(['ログインに失敗しました', err.message]);
        return;
    }
    if (resp.status !== 'ok') {
        if (resp.value === 'anonymous caller') {
            await show_confirm_dialog('anonymousユーザはログインできません');
        } else {
            await show_confirm_dialog('ログインに失敗しました');
        }
        return false;
    }
    await show_confirm_dialog('ログインしました');
    lsSet(sessionStorage, 'login' + address, 'done');
    return true;
}
