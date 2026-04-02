// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

function show_add_chain_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">接続先ブロックチェーンの登録</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating mb-2">
<input type="text" name="name" class="form-control" maxlength="32" placeholder=".">
<label>Display Name</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="text" name="chain" class="form-control" maxlength="64" placeholder=".">
<label>ChainID</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="text" name="url" class="form-control" maxlength="64" placeholder=".">
<label>URL</label>
<div class="invalid-tooltip"></div>
</div>
</form>
</div>
<div class="modal-footer">
<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
<button type="button" class="btn btn-primary" name="ok">登録</button>
</div>
</div>
</div>
</div>`);
    var name = div.querySelector('[name=name]');
    var chain = div.querySelector('[name=chain]');
    var url = div.querySelector('[name=url]');
    var name_input = setup_invalid_tooltip(name);
    var chain_input = setup_invalid_tooltip(chain);
    var url_input = setup_invalid_tooltip(url);
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        if (!name.value) {
            name_input.set_invalid('入力してください');
            return;
        }
        if (!chain.value) {
            chain_input.set_invalid('入力してください');
            return;
        }
        if (!url.value) {
            url_input.set_invalid('入力してください');
            return;
        }
        var origButtonLabel = button.innerText;
        button.disabled = true;
        button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
        try {
            var rpc = new api.RPC(chain.value);
            rpc.connect(url.value);
            var uw = await api.importSigningWallet('es', await api.generateWalletKey('es'));
            await rpc.call(uw, 'c1query', { type: 'a_block', id: 1 });
            await kvs.addChain({ name: name.value, chainID: chain.value, url: url.value });
        } catch (err) {
            console.error(err);
            if (err.message === 'inconsistent signature') {
                chain_input.set_invalid('間違っている可能性があります');
            } else {
                url_input.set_invalid('');
            }
            return;
        } finally {
            button.innerText = origButtonLabel;
            button.disabled = false;
            if (rpc) rpc.close();
        }
        confirm = show_confirm_dialog('登録しました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

function show_add_wallet_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">ウォレットの新規作成</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating mb-2">
<input type="text" name="name" class="form-control" maxlength="32" placeholder=".">
<label>Display Name</label>
<div class="invalid-tooltip"></div>
</div>
</form>
</div>
<div class="modal-footer">
<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
<button type="button" class="btn btn-primary" name="ok">追加</button>
</div>
</div>
</div>
</div>`);
    var name = div.querySelector('[name=name]');
    var name_input = setup_invalid_tooltip(name);
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        if (!name.value) {
            name_input.set_invalid('入力してください');
            return;
        }
        var origButtonLabel = button.innerText;
        button.disabled = true;
        button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
        try {
            var wf = await api.parseWalletFile(await api.createWalletFile('temporary-name', 'temporary-password', 'es'));
            var uw = await api.unlockWalletFile(wf, 'temporary-password');
            await kvs.addWallet({ name: name.value, strgf: uw.stringified, address: uw.address, type: 'local' });
        } catch (err) {
            console.error(err);
            return;
        } finally {
            button.innerText = origButtonLabel;
            button.disabled = false;
        }
        confirm = show_confirm_dialog('作成しました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

function show_export_wallet_modal(prof) {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">ウォレットをファイルにエキスポート</h6>
<a name="download" download href="#" class="d-none">download</a>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div name="password" class="row pt-3 pb-4"></div>
<div name="confirm" class="row pb-4"></div>
</form>
</div>
<div class="modal-footer">
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">実行</button>
</div>
</div>
</div>
</div>
</div>
</div>`);
    var password_form = add_password_form_control(div.querySelector('[name=password]'), 'パスワードを入力してください');
    var confirm_form = add_password_form_control(div.querySelector('[name=confirm]'), '同じパスワードを再入力してください');
    
    add_password_realtime_validation(password_form, confirm_form);
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var name_value = prof.name.replace(/[-\\/.:\*?'"<>|]/g, '').slice(0, 10);
        var password_value = password_form.input.value;
        if (!(password_value.length > 0)) {
            password_form.set_invalid('入力してください');
            return;
        }
        if (!(password_value.length <= 32)) {
            password_form.set_invalid('長すぎます');
            return;
        }
        var confirm_value = confirm_form.input.value;
        if (password_value !== confirm_value) {
            confirm_form.set_invalid('一致しません');
            return;
        }
        button.disabled = true;
        var uwf = JSON.parse(prof.strgf);
        var uw = await api.parseUnlockedWalletFile(prof.strgf);
        var wf_stringified = await api.lockWalletFile(uwf.config, uwf.key, name_value, password_value);
        var blob = new Blob([wf_stringified], { type: 'application/json' });
        var a = div.querySelector('[name=download]');
        a.download = `dbcwallet-${name_value}-${uw.address}.json`;
        a.href = (window.URL || window.webkitURL).createObjectURL(blob);
        a.click();
        confirm = show_confirm_dialog('エキスポートしました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

function show_import_wallet_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">ウォレットをインポート</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating">
<input type="file" class="form-control" name="file">
<label>Wallet File</label>
<div class="invalid-tooltip">
</div>
</div>
<div name="password" class="row pt-3 pb-4"></div>
</form>
</div>
<div class="modal-footer">
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">読込</button>
</div>
</div>
</div>
</div>
</div>
</div>`);
    var file_input = div.querySelector('[name=file]');
    var file_form = setup_invalid_tooltip(file_input);
    var password_form = add_password_form_control(div.querySelector('[name=password]'), 'パスワード');
    
    add_single_password_realtime_validation(password_form, { maxLength: Infinity });
    
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var file = file_input.files[0];
        if (!file) {
            file_form.set_invalid('ウォレットファイルを入力してください');
            return;
        }
        var password_value = password_form.input.value;
        if (!(password_value.length > 0)) {
            password_form.set_invalid('パスワードを入力してください');
            return;
        }
        button.disabled = true;
        try {
            var fr = new FileReader();
            fr.readAsText(file);
            var text = await new Promise((resolve, reject) => {
                fr.onload = () => resolve(fr.result);
                fr.onerror = () => reject(fr.error);
            });
            var wf = await api.parseWalletFile(text);
        } catch (err) {
            console.error(err);
            if (err instanceof Error) err = err.message;
            file_form.set_invalid(String(err));
            button.disabled = false;
            return;
        }
        try {
            var uw = await api.unlockWalletFile(wf, password_value);
        } catch (err) {
            console.error(err);
            if (err instanceof Error) err = err.message;
            if (err === 'invalid password') {
                err = 'パスワードが違います';
            }
            password_form.set_invalid(String(err));
            button.disabled = false;
            return;
        }
        var name = (wf.name || 'wallet').slice(0, 32);
        await kvs.addWallet({ name, strgf: uw.stringified, address: uw.address, type: 'local' });
        confirm = show_confirm_dialog('インポートしました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

function show_export_data_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">格納データをファイルにエキスポート</h6>
<a name="download" download href="#" class="d-none">download</a>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-check form-switch">
<input class="form-check-input" type="checkbox" role="switch" name="incwal" checked>
<label>ウォレットを含める</label>
</div>
<div name="password" class="row pt-3 pb-4"></div>
<div name="confirm" class="row pb-4"></div>
</form>
ウォレットを含めない場合、パスワードは不要です。
</div>
<div class="modal-footer">
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">実行</button>
</div>
</div>
</div>
</div>
</div>
</div>`);
    var incwal = div.querySelector('[name=incwal]');
    var password_form = add_password_form_control(div.querySelector('[name=password]'), 'パスワードを入力してください');
    var confirm_form = add_password_form_control(div.querySelector('[name=confirm]'), '同じパスワードを再入力してください');
    
    add_password_realtime_validation(password_form, confirm_form);
    
    incwal.onchange = () => {
        var checked = incwal.checked;
        if (checked) {
            password_form.input.disabled = false;
            confirm_form.input.disabled = false;
        } else {
            password_form.input.disabled = true;
            confirm_form.input.disabled = true;
        }
    };
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        if (incwal.checked) {
            var password_value = password_form.input.value;
            if (!(password_value.length > 0)) {
                password_form.set_invalid('入力してください');
                return;
            }
            if (!(password_value.length <= 32)) {
                password_form.set_invalid('長すぎます');
                return;
            }
            var confirm_value = confirm_form.input.value;
            if (password_value !== confirm_value) {
                confirm_form.set_invalid('一致しません');
                return;
            }
        }
        button.disabled = true;
        var data = await export_all_data(incwal.checked, password_value);
        var blob = new Blob([data], { type: 'application/json' });
        var a = div.querySelector('[name=download]');
        var d = new Date();
        var d = new Date(d.valueOf() - d.getTimezoneOffset() * 60000);
        var ext = d.toISOString().replace(/[^0-9]/g, '').slice(0, 14);
        a.download = `dbc-wal-config-${ext}.json`;
        a.href = (window.URL || window.webkitURL).createObjectURL(blob);
        a.click();
        confirm = show_confirm_dialog('エキスポートしました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

function show_import_data_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">データをインポート</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating">
<input type="file" class="form-control" name="file">
<label>Data File</label>
<div class="invalid-tooltip">
</div>
</div>
<div class="form-check form-switch pt-3">
<input class="form-check-input" type="checkbox" role="switch" name="merge" checked>
<label>既存データにマージする</label>
</div>
<div class="form-check form-switch pt-3">
<input class="form-check-input" type="checkbox" role="switch" name="incwal" checked>
<label>ウォレットを含める</label>
</div>
<div name="password" class="row pb-4"></div>
</form>
ウォレットを含めない場合、パスワードは不要です。
</div>
<div class="modal-footer">
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">読込</button>
</div>
</div>
</div>
</div>
</div>
</div>`);
    var incwal = div.querySelector('[name=incwal]');
    var merge = div.querySelector('[name=merge]');
    var file_input = div.querySelector('[name=file]');
    var file_form = setup_invalid_tooltip(file_input);
    var password_form = add_password_form_control(div.querySelector('[name=password]'), 'パスワード');
    
    add_single_password_realtime_validation(password_form, { maxLength: Infinity });
    
    incwal.onchange = () => {
        var checked = incwal.checked;
        if (checked) {
            password_form.input.disabled = false;
        } else {
            password_form.input.disabled = true;
        }
    };
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var file = file_input.files[0];
        if (!file) {
            file_form.set_invalid('データファイルを入力してください');
            return;
        }
        button.disabled = true;
        try {
            var fr = new FileReader();
            fr.readAsText(file);
            var text = await new Promise((resolve, reject) => {
                fr.onload = () => resolve(fr.result);
                fr.onerror = () => reject(fr.error);
            });
            var data = JSON.parse(text);
        } catch (err) {
            console.error(err);
            if (err instanceof Error) err = err.message;
            file_form.set_invalid(String(err));
            button.disabled = false;
            return;
        }
        if (incwal.checked) {
            var password_value = password_form.input.value;
            if (!(password_value.length > 0)) {
                password_form.set_invalid('パスワードを入力してください');
                button.disabled = false;
                return;
            }
        }
        try {
            await import_all_data(data, incwal.checked, password_value, merge.checked);
        } catch (err) {
            console.error(err);
            if (err instanceof Error) err = err.message;
            if (err === 'invalid password') {
                password_form.set_invalid('パスワードが違います');
            } else {
                file_form.set_invalid(String(err));
            }
            button.disabled = false;
            return;
        }
        confirm = show_confirm_dialog('インポートしました');
        modal.hide();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}

async function export_all_data(include_wallet, password_value) {
    var chains = [];
    for (var chainTag of await kvs.getChainList()) {
        var prof = await kvs.getChain(chainTag);
        var coins = [];
        for (var tag of await kvs.getCoinList(chainTag)) {
            coins.push(await kvs.getCoin(tag));
        }
        var nfts = [];
        for (var tag of await kvs.getNFTList(chainTag)) {
            nfts.push(await kvs.getNFT(tag));
        }
        chains.push({ prof, coins, nfts });
    }
    var wallets = [];
    if (include_wallet) {
        for (var tag of await kvs.getWalletList()) {
            var prof = await kvs.getWallet(tag);
            var uwf = JSON.parse(prof.strgf);
            var uw = await api.parseUnlockedWalletFile(prof.strgf);
            var wf_stringified = await api.lockWalletFile(uwf.config, uwf.key, '', password_value);
            prof.wf = JSON.parse(wf_stringified);
            delete prof.strgf;
            wallets.push(prof);
        }
    }
    return JSON.stringify({ chains, wallets });
}

async function import_all_data(data, include_wallets, password, merge) {
    var chains = await check_import_chains(data.chains);
    if (include_wallets) var wallets = await check_import_wallets(data.wallets, password);
    await do_import_chains(chains, merge);
    if (include_wallets) await do_import_wallets(wallets, true); // merge always
}

async function check_import_chains(chains) {
    if (!Array.isArray(chains)) throw 'chains not an array';
    for (var chain of chains) {
        if (!chain) throw 'null chain object';
        if (!chain.prof) throw 'null chain.prof object';
        var { name, chainID, url } = chain.prof;
        if (typeof name !== 'string') throw 'chain.prof.name not a string';
        if (typeof chainID !== 'string') throw 'chain.prof.chainID not a string';
        if (typeof url !== 'string') throw 'chain.prof.url not a string';
        if (!Array.isArray(chain.coins)) throw 'chain.coins not an array';
        for (var coin of chain.coins) {
            if (!coin) throw 'null coin object';
            var { name, symbol, cid } = coin;
            if (typeof name !== 'string') throw 'coin.name not a string';
            if (typeof symbol !== 'string') throw 'coin.symbol not a string';
            if (typeof cid !== 'string') throw 'coin.cid not a string';
        }
        if (!Array.isArray(chain.nfts)) throw 'chain.nfts not an array';
        for (var nft of chain.nfts) {
            if (!nft) throw 'null nft object';
            var { name, symbol, cid } = nft;
            if (typeof name !== 'string') throw 'nft.name not a string';
            if (typeof symbol !== 'string') throw 'nft.symbol not a string';
            if (typeof cid !== 'string') throw 'nft.cid not a string';
        }
    }
    return chains;
}

async function check_import_wallets(wallets, password) {
    var unlocked_wallets = [];
    if (!Array.isArray(wallets)) throw 'wallets not an array';
    for (var wallet of wallets) {
        if (!wallet) throw 'null wallet object';
        var { name, type, wf } = wallet; // ignores address
        if (typeof name !== 'string') throw 'wallet.name not a string';
        if (type !== 'local') throw 'wallet.type !== "local"';
        var wf = await api.parseWalletFile(JSON.stringify(wf));
        var uw = await api.unlockWalletFile(wf, password);
        unlocked_wallets.push({ name, strgf: uw.stringified, address: uw.address, type: 'local' });
    }
    return unlocked_wallets;
}

async function do_import_chains(chains, merge) {
    var chainsMap = new Map();
    if (merge) {
        for (var chainTag of await kvs.getChainList()) {
            var prof = await kvs.getChain(chainTag);
            chainsMap.set(prof.chainID, chainTag);
        }
    }
    for (var chain of chains) {
        var { name, chainID, url } = chain.prof;
        var chainTag = chainsMap.get(chainID) || await kvs.addChain({ name, chainID, url }, 'toTail');
        var coinsMap = new Map();
        var nftsMap = new Map();
        if (merge) {
            for (var tag of await kvs.getCoinList(chainTag)) {
                var { cid } = await kvs.getCoin(tag);
                coinsMap.set(cid, tag);
            }
            var nfts = [];
            for (var tag of await kvs.getNFTList(chainTag)) {
                var { cid } = await kvs.getNFT(tag);
                nftsMap.set(cid, tag);
            }
        }
        for (var coin of chain.coins) {
            var { name, symbol, cid } = coin;
            if (coinsMap.has(cid)) continue;
            await kvs.addCoin({ chainTag, name, symbol, cid }, 'toTail');
        }
        for (var nft of chain.nfts) {
            var { name, symbol, cid } = nft;
            if (nftsMap.has(cid)) continue;
            await kvs.addNFT({ chainTag, name, symbol, cid }, 'toTail');
        }
    }
}

async function do_import_wallets(wallets, merge) {
    var addrsMap = new Map();
    if (merge) {
        for (var tag of await kvs.getWalletList()) {
            var prof = await kvs.getWallet(tag);
            addrsMap.set(prof.address, prof);
        }
    }
    for (var w of wallets) {
        if (addrsMap.has(w.address)) continue;
        await kvs.addWallet(w);
    }
}
