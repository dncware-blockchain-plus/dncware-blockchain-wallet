// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

async function show_transfer() {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'Transfer';
    document.querySelector('#bottom-bar').classList.remove('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="row pt-3 pb-2">
<div class="col">
トークンを譲渡します
</div>
</div>
<div name="content-container" class="container overflow-y-scroll overflow-x-hidden">
<form novalidate class="pt-3">
<div class="mb-3">
<div class="form-check form-check-inline">
<label class="form-check-label">Coin
<input class="form-check-input" type="radio" name="coin_or_nft" value="Coin" checked>
</label>
</div>
<div class="form-check form-check-inline">
<label class="form-check-label">NFT
<input class="form-check-input" type="radio" name="coin_or_nft" value="NFT">
</label>
</div>
</div>
<div class="form-floating mb-2">
<select class="form-select" name="chain"></select>
<label>Chain</label>
</div>
<div class="form-floating mb-2">
<select class="form-select" name="wallet"></select>
<label>Wallet</label>
</div>
<div class="form-floating mb-2">
<select class="form-select" name="token"></select>
<label>Token</label>
</div>
<div class="form-floating mb-2">
<input type="text" name="amount" class="form-control" maxlength="40" placeholder=".">
<label name="amount_label">Amount</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="text" name="receipient" class="form-control" maxlength="64" placeholder=".">
<label>Receipient</label>
<div class="invalid-tooltip"></div>
</div>
<div class="row pt-3 justify-content-between">
<div class="col-auto">
<div class="form-check form-switch">
<input class="form-check-input" type="checkbox" role="switch" name="readmode" checked>
<label>Read mode</label>
</div>
</div>
<div class="col-auto">
<button type="button" class="btn btn-primary" name="ok">転送</button>
</div>
</div>
</form>
</div>`;
    var chain = root.querySelector('[name=chain]');
    var wallet = root.querySelector('[name=wallet]');
    var token = root.querySelector('[name=token]');
    var amount = root.querySelector('[name=amount]');
    var amount_form = setup_invalid_tooltip(amount);
    var receipient = root.querySelector('[name=receipient]');
    var receipient_form = setup_invalid_tooltip(receipient);
    var readmode = root.querySelector('[name=readmode]');
    
    amount.addEventListener('input', function() {
        var value = this.value.trim();
        var isNFT = (root.querySelector('[name=coin_or_nft]:checked').value === 'NFT');
        
        if (!value || isNFT) {
            amount_form.set_invalid();
            return;
        }
        if (!/^\d+(\.\d+)?$/.test(value)) {
            amount_form.set_invalid('正の数値を入力してください');
            return;
        }
        var num = parseFloat(value);
        if (!Number.isFinite(num) || num < 1 || num > Number.MAX_SAFE_INTEGER) {
            amount_form.set_invalid('1以上の有効な数値を入力してください');
            return;
        }
        
        amount_form.set_invalid();
    });
    var list = await kvs.getChainList();
    var a = [];
    for (var tag of list) {
        var e = await kvs.getChain(tag);
        a.push(`<option value="${tag}">C#${tag}: ${e.name}</option>`);
    }
    chain.innerHTML = a.join('');
    var list = await kvs.getWalletList();
    var a = [];
    for (var tag of list) {
        var e = await kvs.getWallet(tag);
        a.push(`<option value="${tag}">W#${tag}: ${e.name}</option>`);
    }
    wallet.innerHTML = a.join('');
    root.querySelectorAll('[name=coin_or_nft]').forEach(e => e.onchange = changed);
    chain.onchange = changed;
    await changed();
    resize_handler();

    async function changed() {
        var chainTag = +root.querySelector('[name=chain]').value;
        var isNFT = (root.querySelector('[name=coin_or_nft]:checked').value === 'NFT');
        if (isNFT) {
            root.querySelector('[name=amount_label]').innerText = 'TokenID';
            var list = await kvs.getNFTList(chainTag);
        } else {
            root.querySelector('[name=amount_label]').innerText = 'Amount';
            var list = await kvs.getCoinList(chainTag);
        }
        var a = [];
        for (var tag of list) {
            if (isNFT) {
                var e = await kvs.getNFT(tag);
            } else {
                var e = await kvs.getCoin(tag);
            }
            a.push(`<option value="${tag}">T#${tag}: ${e.name}</option>`);
        }
        token.innerHTML = a.join('');
        
        if (amount.value.trim()) {
            amount.dispatchEvent(new Event('input'));
        }
    }
    root.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var chainTag = +chain.value;
        var walletTag = +wallet.value;
        var tokenTag = +token.value;
        var isNFT = (root.querySelector('[name=coin_or_nft]:checked').value === 'NFT');
        if (!chainTag) {
            set_invalid(chain);
            return;
        }
        if (!walletTag) {
            set_invalid(wallet);
            return;
        }
        if (!tokenTag) {
            set_invalid(token);
            return;
        }
        if (!amount.value) {
            amount_form.set_invalid('入力してください');
            return;
        }
        if (!receipient.value) {
            receipient_form.set_invalid('入力してください');
            return;
        }
        var origButtonLabel = button.innerText;
        button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
        button.disabled = true;
        try {
            var { chainID, url } = await kvs.getChain(chainTag);
            var { strgf, address, type } = await kvs.getWallet(walletTag);
            if (isNFT) {
                var { cid } = await kvs.getNFT(tokenTag);
            } else {
                var { cid } = await kvs.getCoin(tokenTag);
            }
            if (type === 'eth' && !readmode.checked) {
                var uw = await api.importSigningWallet('esth', { external: 'eth', address });
            } else {
                var uw = await api.parseUnlockedWalletFile(strgf);
            }
            var rpc = new api.RPC(chainID);
            rpc.connect(url);
            var options = {};
            if (readmode.checked) {
                Object.assign(options, { readmode: 'fast' });
            }
            if (isNFT) {
                var resp = await rpc.call(uw, 'c1query', { type: 'search', key: 'me' });
                var { id } = resp.value[0];
                var resp = await rpc.call(uw, cid, { func: 'transferFrom', args: { from: id, to: receipient.value, tokenId: amount.value } }, options);
            } else {
                var resp = await rpc.call(uw, cid, { func: 'transfer', args: { to: receipient.value, value: +amount.value } }, options);
            }
            if (resp.status === 'ok') {
                if (isNFT) {
                    await kvs.Log('api', [`Transfer NFT ${amount.value}`, `to ${receipient.value}`], `C#${chainTag},W#${walletTag},T#${tokenTag}`);
                } else {
                    await kvs.Log('api', [`Transfer Coin ${+amount.value}`, `to ${receipient.value}`], `C#${chainTag},W#${walletTag},T#${tokenTag}`);
                }
            }
            await show_confirm_dialog(['Response:', JSON.stringify(resp)]);
        } catch (err) {
            console.error(err);
            await show_confirm_dialog(['Error:', String(err)]);
        } finally {
            button.innerText = origButtonLabel;
            button.disabled = false;
        }
    }

}
