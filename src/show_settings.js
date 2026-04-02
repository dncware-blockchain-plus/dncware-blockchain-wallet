// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

async function show_settings() {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'Settings';
    document.querySelector('#bottom-bar').classList.remove('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="container pt-3"><ol class="breadcrumb"></ol></div>
<div name="content-container" class="container overflow-y-scroll overflow-x-hidden"></div>
`;
    var content = root.querySelector('[name=content-container]');
    draw('top', show_top);

    function draw(c, handler) {
        var ol = root.querySelector('.breadcrumb');
        var li = ol.querySelector('li.active');
        if (li) {
            li.innerHTML = `<a href="#">${li.innerText}</a>`;
            li.classList.remove('active');
        }
        var li = create_element(`<li class="breadcrumb-item active">${c}</li>`);
        ol.append(li);
        content.innerHTML = '';
        resize_handler();
        handler().then(div => content.append(div)).catch(console.error);
        li.onclick = () => {
            if (li.classList.contains('active')) return;
            li.innerText = li.innerText;
            li.classList.add('active');
            var bs = [...ol.querySelectorAll('li')];
            bs.slice(bs.indexOf(li) + 1).forEach(e => e.remove());
            content.innerHTML = '';
            resize_handler();
            handler().then(div => content.append(div)).catch(console.error);
        };
    }

    function breadcrumb_up() {
        var ol = root.querySelector('.breadcrumb');
        var bs = [...ol.querySelectorAll('li')];
        bs[bs.length - 2].onclick();
    }

    async function show_top() {
        var div = create_element(`
<ul class="list-group">
<li class="list-group-item text-break" name="chains">
<h5>Chains</h5>
<p class="mb-2">接続先ブロックチェーンの管理</p>
</li>
<li class="list-group-item text-break" name="wallets">
<h5>Wallets</h5>
<p class="mb-2">ウォレットの管理</p>
</li>
<li class="list-group-item text-break" name="data">
<h5>Data</h5>
<p class="mb-2">作成/インポート/エキスポート</p>
</li>
<li class="list-group-item text-break" name="system">
<h5>System</h5>
<p class="mb-2">システム管理</p>
</li>
<li class="list-group-item text-break d-none" name="options">
<h5>Options</h5>
<p class="mb-2">その他の設定</p>
</li>
</ul>`);
        div.querySelector('[name=wallets]').onclick = event => {
            draw('wallets', show_wallets);
        };
        div.querySelector('[name=chains]').onclick = event => {
            draw('chains', show_chains);
        };
        div.querySelector('[name=data]').onclick = event => {
            draw('data', show_data);
        };
        div.querySelector('[name=system]').onclick = event => {
            draw('system', show_system);
        };
        div.querySelector('[name=options]').onclick = event => {
            draw('options', show_options); //TODO
        };
        return div;
    }

    async function show_data() {
        var div = create_element(`
<ul class="list-group">
<li class="list-group-item text-break" name="new_chain">
<h5>New Chain</h5>
<p class="mb-2">接続先ブロックチェーンの登録</p>
</li>
<li class="list-group-item text-break" name="new_wallet">
<h5>New Wallet</h5>
<p class="mb-2">ウォレットの新規作成</p>
</li>
<li class="list-group-item text-break" name="import_wallet">
<h5>Importing Wallet</h5>
<p class="mb-2">ウォレットをファイルからインポート</p>
</li>
<li class="list-group-item text-break" name="import_data">
<h5>Importing Data</h5>
<p class="mb-2">データのインポート</p>
</li>
<li class="list-group-item text-break" name="export_data">
<h5>Exporting Data</h5>
<p class="mb-2">データのエキスポート</p>
</li>
</ul>`);
        div.querySelector('[name=new_chain]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_add_chain_modal();
            item.classList.remove('active');
        };
        div.querySelector('[name=new_wallet]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_add_wallet_modal();
            item.classList.remove('active');
        };
        div.querySelector('[name=import_wallet]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_import_wallet_modal();
            item.classList.remove('active');
        };
        div.querySelector('[name=import_data]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_import_data_modal();
            item.classList.remove('active');
        };
        div.querySelector('[name=export_data]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_export_data_modal();
            item.classList.remove('active');
        };
        return div;
    }

    async function show_system() {
        var div = create_element(`
<ul class="list-group">
<li class="list-group-item text-break" name="logout">
<h5>Logout</h5>
<p class="mb-2">ログアウトします</p>
</li>
<li class="list-group-item text-break" name="update">
<h5>Update</h5>
<p class="mb-2">アプリを更新します</p>
</li>
<li class="list-group-item text-break" name="password">
<h5>Changing Password</h5>
<p class="mb-2">パスワードを変更します</p>
</li>
<li class="list-group-item text-break" name="logs">
<h5>Logs</h5>
<p class="mb-2">操作履歴を表示します</p>
</li>
</ul>`);
        div.querySelector('[name=logout]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            if (await show_confirm_dialog('ログアウトしますか', { cancelable: true })) {
                sessionStorage.clear();
                return location.reload();
            }
            item.classList.remove('active');
        };
        div.querySelector('[name=update]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            //TODO update apl
            item.classList.remove('active');
        };
        div.querySelector('[name=password]').onclick = async event => {
            var item = event.currentTarget;
            item.classList.add('active');
            await show_change_password_modal();
            item.classList.remove('active');
        };
        div.querySelector('[name=logs]').onclick = async event => {
            draw('logs', show_logs);
        };
        return div;
    }

    async function show_logs() {
        var div = create_element(`
<ul class="list-group">
</ul>`);
        var records = await kvs.getLogs();
        for (var e of records) {
            var [type, i, time, tgt] = e;
            tgt = tgt || '';
            var args = e.slice(4);
            var li = create_element(`
<li class="list-group-item">
<div class="row">
<div class="col-auto fs-7">${new Date(time).toLocaleString()}</div>
<div class="col fs-7 text-end" name="type-tgt">${type}</div>
</div>
<div class="row">
<div class="col-auto text-truncate fw-bold">${args[0]}</div>
<div class="col-auto flex-grow-1 fs-7 text-truncate text-end">${args[1]}</div>
</div>
</li>
`);
            if (tgt) {
                li.querySelector('[name=type-tgt]').append(`(${tgt})`);
            }
            div.append(li);
        }

        return div;
    }

    async function show_wallets() {
        var div = create_element(`<ul class="list-group"></ul>`);
        var list = await kvs.getWalletList();
        if (list.length === 0) {
            div.append('ウォレットがありません');
        }
        var a = [];
        for (let tag of list) {
            var e = await kvs.getWallet(tag);
            let li = create_element(`
<li class="list-group-item">
<div class="row justify-content-between">
<div class="col-auto text-break fw-bold">${e.name}</div>
<div class="col-auto text-break fs-7">W#${tag}</div>
</div>
<div class="row">
<div class="col text-truncate fs-7">${e.address}</div>
</div>
</li>`);
            div.append(li);
            li.onclick = () => {
                li.classList.add('active');
                draw('W#' + tag, () => show_a_wallet(tag));
            };
        }
        return div;
    }

    async function show_chains() {
        var div = create_element(`<ul class="list-group"></ul>`);
        var list = await kvs.getChainList();
        if (list.length === 0) {
            div.append('接続先ブロックチェーンが登録されていません');
        }
        var a = [];
        for (let tag of list) {
            var e = await kvs.getChain(tag);
            let li = create_element(`
<li class="list-group-item">
<div class="row justify-content-between">
<div class="col-auto text-break fw-bold fs-5">${e.name}</div>
<div class="col-auto text-break fs-7">C#${tag}</div>
</div>
<div class="row">
<div class="col text-truncate">${e.chainID}</div>
</div>
<div class="row">
<div class="col text-truncate fs-7">${e.url}</div>
</div>
</li>`);
            div.append(li);
            li.onclick = () => {
                li.classList.add('active');
                draw('C#' + tag, () => show_a_chain(tag));
            };
        }
        return div;
    }

    async function show_coins(chainTag) {
        var div = create_element(`<ul class="list-group"></ul>`);
        var list = await kvs.getCoinList(chainTag);
        if (list.length === 0) {
            div.append('該当するコインが登録されていません');
        }
        var a = [];
        for (let tag of list) {
            var e = await kvs.getCoin(tag);
            let li = create_element(`
<li class="list-group-item">
<div class="row justify-content-between">
<div class="col-auto text-break fw-bold fs-5">${e.name}</div>
<div class="col-auto text-break fs-7">T#${tag}</div>
</div>
<div class="row justify-content-between">
<div class="col-auto text-truncate">${e.symbol}</div>
<div class="col-auto text-truncate">${e.cid}</div>
</div>
</li>`);
            div.append(li);
            li.onclick = () => {
                li.classList.add('active');
                draw('T#' + tag, () => show_a_coin(tag));
            };
        }
        return div;
    }

    async function show_nfts(chainTag) {
        var div = create_element(`<ul class="list-group"></ul>`);
        var list = await kvs.getNFTList(chainTag);
        if (list.length === 0) {
            div.append('該当するNFTが登録されていません');
            return div;
        }
        var a = [];
        for (let tag of list) {
            var e = await kvs.getNFT(tag);
            let li = create_element(`
<li class="list-group-item">
<div class="row justify-content-between">
<div class="col-auto text-break fw-bold fs-5">${e.name}</div>
<div class="col-auto text-break fs-7">T#${tag}</div>
</div>
<div class="row justify-content-between">
<div class="col-auto text-truncate">${e.symbol}</div>
<div class="col-auto text-truncate">${e.cid}</div>
</div>
</li>`);
            div.append(li);
            li.onclick = () => {
                li.classList.add('active');
                draw('T#' + tag, () => show_a_nft(tag));
            };
        }
        return div;
    }

    async function show_a_chain(tag) {
        var div = create_element(`
<form novalidate>
<div class="mb-3">
<label class="d-block">
Display Name
<input type="text" name="name" class="form-control" maxlength="32">
</label>
</div>
<div class="mb-3">
<label class="d-block">
ChainID
<input type="text" name="chain" class="form-control" readonly>
</label>
</div>
<div class="mb-3">
<label class="d-block">
URL
<input type="text" name="url" class="form-control" maxlength="64">
</label>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="delete" class="btn btn-outline-danger">削除</button>
</div>
<div class="col-auto">
<button type="button" name="coins" class="btn btn-outline-success">Coins</button>
</div>
<div class="col-auto">
<button type="button" name="nfts" class="btn btn-outline-success">NFTs</button>
</div>
<div class="col-auto">
<button type="button" name="save" class="btn btn-primary">保存</button>
</div>
</div>
</form>
`);
        var name = div.querySelector('[name=name]');
        var chain = div.querySelector('[name=chain]');
        var url = div.querySelector('[name=url]');
        var prof = await kvs.getChain(tag);
        name.value = prof.name;
        chain.value = prof.chainID;
        url.value = prof.url;
        div.querySelector('button[name=save]').onclick = async () => {
            if (!name.value) {
                set_invalid(name);
                return;
            }
            if (!url.value) {
                set_invalid(url);
                return;
            }
            prof.name = name.value;
            prof.url = url.value;
            await kvs.updateChain(tag, prof);
            await show_confirm_dialog('保存しました');
            breadcrumb_up();
        };
        div.querySelector('button[name=delete]').onclick = async () => {
            if (!await show_confirm_dialog('本当に削除しますか？', { cancelable: true })) return;
            await kvs.deleteChain(tag);
            await show_confirm_dialog('削除しました');
            breadcrumb_up();
        };
        div.querySelector('button[name=coins]').onclick = async () => {
            draw('coins', () => show_coins(tag));
        };
        div.querySelector('button[name=nfts]').onclick = async () => {
            draw('nfts', () => show_nfts(tag));
        };
        return div;
    }

    async function show_a_wallet(tag) {
        var div = create_element(`
<form novalidate>
<div class="mb-3">
<label class="d-block">
Display Name
<input type="text" name="name" class="form-control" maxlength="32">
</label>
</div>
<div class="mb-3">
<label class="d-block">
Address
<input type="text" name="address" class="form-control" readonly>
</label>
</div>
<div class="mb-3">
<label class="d-block">
Type
<input type="text" name="type" class="form-control" readonly>
</label>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="delete" class="btn btn-outline-danger">削除</button>
</div>
<div class="col-auto">
<button type="button" name="export" class="btn btn-outline-success">Export</button>
</div>
<div class="col-auto">
<button type="button" name="save" class="btn btn-primary">保存</button>
</div>
</div>
</form>
`);
        var name = div.querySelector('[name=name]');
        var address = div.querySelector('[name=address]');
        var type = div.querySelector('[name=type]');
        var prof = await kvs.getWallet(tag);
        name.value = prof.name;
        address.value = prof.address;
        type.value = prof.type;
        div.querySelector('button[name=save]').onclick = async () => {
            if (!name.value) {
                set_invalid(name);
                return;
            }
            prof.name = name.value;
            await kvs.updateWallet(tag, prof);
            await show_confirm_dialog('保存しました');
            breadcrumb_up();
        };
        if (prof.type === 'local') {
            div.querySelector('button[name=delete]').onclick = async () => {
                if (!await show_confirm_dialog('本当に削除しますか？', { cancelable: true })) return;
                await kvs.deleteWallet(tag);
                await show_confirm_dialog('削除しました');
                breadcrumb_up();
            };
            div.querySelector('button[name=export]').onclick = () => {
                show_export_wallet_modal(prof);
            };
        } else {
            div.querySelector('button[name=delete]').remove();
            div.querySelector('button[name=export]').remove();
        }
        return div;
    }

    async function show_a_coin(tag) {
        var div = create_element(`
<form novalidate>
<div class="mb-3">
<label class="d-block">
Display Name
<input type="text" name="name" class="form-control" maxlength="32">
</label>
</div>
<div class="mb-3">
<label class="d-block">
Symbol
<input type="text" name="symbol" class="form-control" maxlength="10">
</label>
</div>
<div class="mb-3">
<label class="d-block">
ContractID
<input type="text" name="cid" class="form-control" readonly>
</label>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="delete" class="btn btn-outline-danger">削除</button>
</div>
<div class="col-auto">
<button type="button" name="save" class="btn btn-primary">保存</button>
</div>
</div>
</form>
`);
        var name = div.querySelector('[name=name]');
        var symbol = div.querySelector('[name=symbol]');
        var cid = div.querySelector('[name=cid]');
        var prof = await kvs.getCoin(tag);
        name.value = prof.name;
        symbol.value = prof.symbol;
        cid.value = prof.cid;
        div.querySelector('button[name=save]').onclick = async () => {
            if (!name.value) {
                set_invalid(name);
                return;
            }
            if (!symbol.value) {
                set_invalid(symbol);
                return;
            }
            prof.name = name.value;
            prof.symbol = symbol.value;
            await kvs.updateCoin(tag, prof);
            await show_confirm_dialog('保存しました');
            breadcrumb_up();
        };
        div.querySelector('button[name=delete]').onclick = async () => {
            if (!await show_confirm_dialog('本当に削除しますか？', { cancelable: true })) return;
            await kvs.deleteCoin(tag);
            await show_confirm_dialog('削除しました');
            breadcrumb_up();
        };
        return div;
    }

    async function show_a_nft(tag) {
        var div = create_element(`
<form novalidate>
<div class="mb-3">
<label class="d-block">
Display Name
<input type="text" name="name" class="form-control" maxlength="32">
</label>
</div>
<div class="mb-3">
<label class="d-block">
Symbol
<input type="text" name="symbol" class="form-control" maxlength="10">
</label>
</div>
<div class="mb-3">
<label class="d-block">
ContractID
<input type="text" name="cid" class="form-control" readonly>
</label>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="delete" class="btn btn-outline-danger">削除</button>
</div>
<div class="col-auto">
<button type="button" name="save" class="btn btn-primary">保存</button>
</div>
</div>
</form>
`);
        var name = div.querySelector('[name=name]');
        var symbol = div.querySelector('[name=symbol]');
        var cid = div.querySelector('[name=cid]');
        var prof = await kvs.getNFT(tag);
        name.value = prof.name;
        symbol.value = prof.symbol;
        cid.value = prof.cid;
        div.querySelector('button[name=save]').onclick = async () => {
            if (!name.value) {
                set_invalid(name);
                return;
            }
            if (!symbol.value) {
                set_invalid(symbol);
                return;
            }
            prof.name = name.value;
            prof.symbol = symbol.value;
            await kvs.updateNFT(tag, prof);
            await show_confirm_dialog('保存しました');
            breadcrumb_up();
        };
        div.querySelector('button[name=delete]').onclick = async () => {
            if (!await show_confirm_dialog('本当に削除しますか？', { cancelable: true })) return;
            await kvs.deleteNFT(tag);
            await show_confirm_dialog('削除しました');
            breadcrumb_up();
        };
        return div;
    }
}
