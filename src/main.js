// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

var api;
var kvs;
(async function() {
    api = await import('./dncware-blockchain-browser-api.mjs');
    kvs = new KVS();
    try {
        await kvs.connect();
    } catch (err) {
        switch (err) {
            case 'not initialized':
                return show_initialize();
            case 'session not found':
            case 'session invalid':
            case 'session expired':
                return show_login();
            default:
                console.error(err);
                return;
        }
    }
    await handle_eth_wallets();
    var page = getURLParameterByName('page');
    switch (page) {
        default:
            return show_dashboard();
        case 'proxy':
            return show_proxy();
        case 'transfer':
            return show_transfer();
        case 'call':
            return show_call();
        case 'settings':
            return show_settings();
    }
})().catch(err => {
    console.error(err);
    show_confirm_dialog(JSON.stringify(['DEBUG', (err.message + err.stack) || err])); //TODO
});
