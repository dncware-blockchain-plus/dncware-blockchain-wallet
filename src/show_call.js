// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

async function show_call() {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'CallTX';
    document.querySelector('#bottom-bar').classList.remove('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="row pt-3 pb-2">
<div class="col">
トランザクションを発行します
</div>
</div>
<div name="content-container" class="container overflow-y-scroll overflow-x-hidden">
<form novalidate class="pt-3">
<div class="form-floating mb-2">
<select class="form-select" name="chain"></select>
<label>Chain</label>
</div>
<div class="form-floating mb-2">
<select class="form-select" name="wallet"></select>
<label>Wallet</label>
</div>
<div class="form-floating mb-2">
<input type="text" name="contract" class="form-control" maxlength="64" placeholder=".">
<label>Contract</label>
<div class="invalid-tooltip"></div>
</div>
<div class="position-relative mb-3">
<label class="d-block">Arguments</label>
<textarea name="args" class="form-control" rows="3" placeholder="{ JSON format }"></textarea>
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
<button type="button" class="btn btn-primary" name="ok">送信</button>
</div>
</div>
</form>
</div>`;
    var chain = root.querySelector('[name=chain]');
    var wallet = root.querySelector('[name=wallet]');
    var contract = root.querySelector('[name=contract]');
    var contract_form = setup_invalid_tooltip(contract);
    var args = root.querySelector('[name=args]');
    var args_form = setup_invalid_tooltip(args);
    var readmode = root.querySelector('[name=readmode]');
    
    contract.addEventListener('input', function() {
        var value = this.value.trim();
        
        if (!value) {
            contract_form.set_invalid();
            return;
        }
        
        if (!api.isUnifiedName(value) && api.getTypeofId(value) !== 'contract') {
            contract_form.set_invalid('形式が不正です');
            return;
        }
        
        contract_form.set_invalid();
    });
    
    args.addEventListener('input', function() {
        var value = this.value.trim();
        
        if (!value) {
            args_form.set_invalid();
            return;
        }
        
        try {
            var args_obj = JSON.parse(value);
            if (typeof args_obj !== 'object' || args_obj === null) {
                args_form.set_invalid('オブジェクト形式のJSONを入力してください');
                return;
            }
            args_form.set_invalid();
        } catch (err) {
            args_form.set_invalid('JSON形式で入力してください');
        }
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
    resize_handler();
    root.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var chainTag = +chain.value;
        var walletTag = +wallet.value;
        if (!chainTag) {
            set_invalid(chain);
            return;
        }
        if (!walletTag) {
            set_invalid(wallet);
            return;
        }
        if (!contract.value) {
            contract_form.set_invalid('入力してください');
            return;
        }
        if (!api.isUnifiedName(contract.value) && api.getTypeofId(contract.value) !== 'contract') {
            contract_form.set_invalid('形式が不正です');
            return;
        }
        try {
            var args_obj = JSON.parse(args.value || '{}');
            if (typeof args_obj !== 'object') throw 'error';
        } catch (err) {
            args_form.set_invalid('JSON形式で入力してください');
            return;
        }
        var origButtonLabel = button.innerText;
        button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
        button.disabled = true;
        try {
            var { chainID, url } = await kvs.getChain(chainTag);
            var { strgf, address, type } = await kvs.getWallet(walletTag);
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
            var resp = await rpc.call(uw, contract.value, args_obj, options);
            if (resp.status === 'ok') {
                await kvs.Log('api', [`Call ${contract.value}`, resp.txid], `C#${chainTag},W#${walletTag}`);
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
