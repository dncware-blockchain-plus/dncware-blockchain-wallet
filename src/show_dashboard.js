// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

function setup_copy_and_paste(div) {
    div.querySelectorAll('.bi-back').forEach(dom => dom.onclick = e => {
        var text = e.target.nextElementSibling.textContent;
        navigator.clipboard.writeText(text);
        var tooltip = bootstrap.Tooltip.getInstance(e.target) || new bootstrap.Tooltip(e.target)
        tooltip.show();
        setTimeout(() => tooltip.hide(), 1000);
    });
}

async function show_dashboard() {
    document.querySelector('#bottom-bar').classList.remove('d-none');
    await check_chain_and_wallet();

    var list = await kvs.getChainList();
    var chainTag = list[0];
    var chainProf = await kvs.getChain(chainTag);

    var root = document.querySelector('#root-container');
    root.innerHTML = `
<!-- CAROUSEL -->
<div class="row pt-2 pb-2">
<div id="wallets_carousel" class="carousel carousel-dark slide d-none">
<div class="carousel-inner px-2"></div>
<button class="carousel-control-prev w-auto" type="button" data-bs-target="#wallets_carousel" data-bs-slide="prev">
<span class="carousel-control-prev-icon"></span>
</button>
<button class="carousel-control-next w-auto" type="button" data-bs-target="#wallets_carousel" data-bs-slide="next">
<span class="carousel-control-next-icon"></span>
</button>
</div>
</div>
<!-- TABS -->
<div class="row pb-2">
<ul class="nav nav-tabs justify-content-center" role="tablist">
<li class="nav-item" role="presentation">
<button class="nav-link" type="button" role="tab" data-bs-toggle="tab" data-bs-target="#coins-pane">Coins</button>
</li>
<li class="nav-item" role="presentation">
<button class="nav-link" type="button" role="tab" data-bs-toggle="tab" data-bs-target="#nfts-pane">NFTs</button>
</li>
<li class="nav-item" role="presentation">
<button class="nav-link" type="button" role="tab" data-bs-toggle="tab" data-bs-target="#history-pane">History</button>
</li>
</ul>
</div>
<!-- BUTTONS -->
<div class="row justify-content-end pb-2">
<div class="col-1"><i class="bi-plus" name="plus"></i></div>
<div class="col-2 text-center"><i class="bi-arrow-repeat" name="reload"></i></div>
</div>
<!-- CONTENT -->
<div name="content-container" class="container overflow-y-auto">
<div class="row">
<div class="tab-content">
<div class="tab-pane fade" id="coins-pane" role="tabpanel">
<ul class="list-group"></ul>
</div>
<div class="tab-pane fade" id="nfts-pane" role="tabpanel">
<ul class="list-group"></ul>
</div>
<div class="tab-pane fade" id="history-pane" role="tabpanel">
<ul class="list-group"></ul>
</div>
</div>
</div>
</div>`;
    var tab = getURLParameterByName('tab');
    var current_tab;
    switch (tab) {
        default:
            tab = 'coins';
        case 'coins':
        case 'nfts':
        case 'history':
            root.querySelector(`[data-bs-target="#${tab}-pane"]`).click();
            current_tab = tab;
    }
    for (let tab of ['coins', 'nfts', 'history']) {
        root.querySelector(`[data-bs-target="#${tab}-pane"]`).onclick = () => {
            history.replaceState('', '', `?tab=${tab}`);
            current_tab = tab;
        };
    }

    var walletCtxs = new Map();
    var selectedWalletCtx = {};
    var carousel = root.querySelector('#wallets_carousel');
    var carousel_inner = carousel.querySelector('.carousel-inner');
    carousel_inner.innerHTML = '';
    var list = await kvs.getWalletList();
    for (let tag of list) {
        walletCtxs.set(tag, { tag });
        var e = await kvs.getWallet(tag);
        var e1 = e1 || e;
        let wal = create_element(`
<div class="carousel-item ${e1==e?'active':''}" name="${tag}">
<div class="card bg-success-subtle mx-2">
<div class="card-body">
<h5 class="card-title user-select-all">${e.name}</h5>
<div class="form-check form-switch form-check-reverse">
<input class="form-check-input" type="checkbox" role="switch" name="enabled-${tag}">
</div>
<div>Address: </div>
<div class="text-truncate text-end">
<i class="bi-back ms-4 me-1" data-bs-trigger="manual" data-bs-title="Address copied"></i>
<span class="user-select-all">${e.address}</span>
</div>
<div class="border-bottom mt-1"></div>
<div>ID: </div>
<div class="text-truncate text-end" name="wallet-${tag}">
<span class="placeholder col-8 me-2"></span>
</div>
</div>
</div>
</div>`);
        carousel_inner.append(wal);
        let enabled = wal.querySelector('[role=switch]');
        enabled.checked = (lsGet(localStorage, `wal-${tag}-${chainTag}-disabled`) !== 'true');
        enabled.onchange = () => {
            lsSet(localStorage, `wal-${tag}-${chainTag}-disabled`, enabled.checked ? 'false' : 'true');
            wallet_changed();
        };
    }
    carousel.classList.remove('d-none');
    setup_copy_and_paste(carousel);
    carousel.addEventListener('slide.bs.carousel', wallet_changing);
    carousel.addEventListener('slid.bs.carousel', wallet_changed);
    wallet_changed();

    var ttl = document.querySelector('#top-bar .row');
    ttl.innerHTML = `<div class="col"><button class="btn btn-sm btn-outline-success w-100 text-truncate bg-white" type="button">${chainProf.name}</button></div>`;
    ttl.onclick = show_chains_modal;
    resize_handler();
    window.onresize = resize_handler;
    root.querySelector('[name=plus]').onclick = plus_token;
    root.querySelector('[name=reload]').onclick = reload_pane_all;

    function wallet_changing() {
        var rpc = selectedWalletCtx.rpc;
        if (!rpc) return;
        delete selectedWalletCtx.rpc;
        rpc.close('canceled');
        root.querySelectorAll('[name=content-container] ul').forEach(e => e.innerHTML = '');
    }

    function wallet_changed() {
        wallet_changing();
        var tag = +carousel.querySelector('.active').getAttribute('name');
        var ctx = walletCtxs.get(tag);
        selectedWalletCtx = ctx;
        kvs.selectWallet(tag).catch(console.error);
        if (!carousel.querySelector(`[name=enabled-${tag}]`).checked) return;
        var rpc = new api.RPC(chainProf.chainID);
        rpc.connect(chainProf.url);
        ctx.rpc = rpc;
        (async function() {
            if (!ctx.loading && !ctx.uw) {
                ctx.loading = true;
                var div = carousel_inner.querySelector(`[name=wallet-${tag}]`);
                div.classList.add('placeholder-glow');
                try {
                    await wallet_load(ctx);
                } finally {
                    div.classList.remove('placeholder-glow');
                    delete ctx.loading;
                }
            }
            if (selectedWalletCtx !== ctx) return;
            await reload_pane_all();
        })().catch(console.error);
    }

    async function wallet_load(ctx) {
        var { tag, rpc } = ctx;
        var { type, strgf, address } = await kvs.getWallet(tag);
        var uw = await api.parseUnlockedWalletFile(strgf);
        if (type === 'eth') {
            if (!await login_eth_wallets({ address, uw, rpc })) {
                var enabled = carousel.querySelector(`[name=enabled-${tag}]`);
                enabled.checked = false;
                enabled.onchange();
                return;
            }
        }
        var resp = await rpc.call(uw, 'c1query', { type: 'search', key: 'me' });
        var { id: uid, name } = resp.value[0];
        var div = carousel_inner.querySelector(`[name=wallet-${tag}]`);
        div.innerHTML = `
<i class="bi-back ms-4 me-1" data-bs-trigger="manual" data-bs-title="ID copied"></i>
<span>${uid}</span>
<span>(${name})</span>`;
        setup_copy_and_paste(div);
        Object.assign(ctx, { uw, uid });
    }

    function plus_token() {
        if (!['coins', 'nfts'].includes(current_tab)) return;
        var ctx = selectedWalletCtx;
        if (!ctx.uw) return;
        var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">トークンの追加</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating">
<input type="text" name="cid" class="form-control" maxlength="40" placeholder=".">
<label>Contract ID</label>
<div class="invalid-tooltip"></div>
</div>
</form>
</div>
<div class="modal-footer">
<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>
<button type="button" class="btn btn-outline-primary" name="ok">次へ</button>
</div>
</div>
</div>
</div>`);
        var cid = div.querySelector('[name=cid]');
        var { set_invalid } = setup_invalid_tooltip(cid);
        
        cid.addEventListener('input', function() {
            var value = this.value.trim();
            
            if (!value) {
                set_invalid();
                return;
            }
            
            if (!api.isUnifiedName(value) && api.getTypeofId(value) !== 'contract') {
                set_invalid('IDの形式が不正です');
                return;
            }
            
            set_invalid();
        });
        
        var modal = show_modal(div);
        div.querySelector('[name=ok]').onclick = async event => {
            var button = event.currentTarget;
            if (!cid.value) {
                set_invalid('入力してください');
                return;
            }
            if (!api.isUnifiedName(cid.value) && api.getTypeofId(cid.value) !== 'contract') {
                set_invalid('IDの形式が不正です');
                return;
            }
            var origButtonLabel = button.innerText;
            button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
            button.disabled = true;
            try {
                var { rpc, uw } = ctx;
                var resp = await rpc.call(uw, 'c1query', { type: 'search', key: cid.value, limit: 1 });
                if (resp.status !== 'ok') throw resp;
                if (resp.value.length !== 1) {
                    set_invalid('IDがみつかりません');
                    return;
                }
                var cid_value = resp.value[0].id;
                if (cid_value.slice(0, 2) !== 'c0') {
                    set_invalid('コントラクトの種類が違います');
                    return;
                }
                var name_def = '';
                var symbol_def = '';
                try {
                    var resp = await rpc.call(uw, cid_value, { func: 'name' }, { readmode: 'fast' });
                    if (resp.status !== 'read') throw resp;
                    var name_def = resp.value;
                } catch (err) {
                    console.error(cid_value, 'name:', err);
                }
                try {
                    var resp = await rpc.call(uw, cid_value, { func: 'symbol' }, { readmode: 'fast' });
                    if (resp.status !== 'read') throw resp;
                    var symbol_def = resp.value;
                } catch (err) {
                    console.error(cid_value, 'symbol:', err);
                }
            } catch (err) {
                console.error(err);
                set_invalid('アクセスできません');
                return;
            } finally {
                button.innerText = origButtonLabel;
                button.disabled = false;
            }
            modal.hide();
            plus_token_next(name_def, symbol_def, cid_value);
        };
    }

    function plus_token_next(name_def, symbol_def, cid_value) {
        var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">トークンの追加</h6>
</div>
<div class="modal-body">
<form novalidate onsubmit="return false">
<div class="form-floating mb-2">
<input type="text" name="name" class="form-control" maxlength="32" placeholder=".">
<label>Display Name</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="text" name="symbol" class="form-control" maxlength="10" placeholder=".">
<label>Symbol Name</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="text" name="cid" class="form-control" readonly>
<label>Contract ID</label>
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
        var symbol = div.querySelector('[name=symbol]');
        var cid = div.querySelector('[name=cid]');
        var name_input = setup_invalid_tooltip(name);
        var symbol_input = setup_invalid_tooltip(symbol);
        name.value = name_def.slice(0, +name.getAttribute('maxlength'));
        symbol.value = symbol_def.slice(0, +symbol.getAttribute('maxlength'));
        cid.value = cid_value;
        var modal = show_modal(div);
        div.querySelector('[name=ok]').onclick = async event => {
            var button = event.currentTarget;
            if (!name.value) {
                name_input.set_invalid('入力してください');
                return;
            }
            if (!symbol.value) {
                symbol_input.set_invalid('入力してください');
                return;
            }
            button.disabled = true;
            switch (current_tab) {
                case 'coins':
                    await kvs.addCoin({ chainTag, name: name.value, symbol: symbol.value, cid: cid_value });
                    break;
                case 'nfts':
                    await kvs.addNFT({ chainTag, name: name.value, symbol: symbol.value, cid: cid_value });
                    break;
            }
            location.reload();
        };
    }

    async function reload_pane_all() {
        var ctx = selectedWalletCtx;
        if (!ctx.uw) return;
        if (ctx.reloading) return;
        ctx.reloading = true;
        try {
            await Promise.all([show_coins(ctx), show_nfts(ctx), show_history(ctx)]);
        } catch (err) {
            console.error(err);
        } finally {
            delete ctx.reloading;
        }
    }

    async function show_coins(ctx) {
        var list = await kvs.getCoinList(chainTag);
        var es = new Map();
        var a = [];
        for (var tag of list) {
            var e = await kvs.getCoin(tag);
            es.set(tag, e);
            a.push(`
<li class="list-group-item">
<div class="row">
<div class="col text-truncate fw-bold">${e.name}</div>
</div>
<div class="row">
<div class="col-7 text-truncate placeholder-glow" name="coin-${tag}">
<span class="placeholder col-5 me-2"></span>
</div>
<div class="col-5 text-end">
(<span class="fw-light">${e.cid}</span>)
</div>
</div>
</li>`);
        }
        if (selectedWalletCtx !== ctx) return;
        var ul = root.querySelector('#coins-pane ul');
        ul.innerHTML = a.join('');
        var ps = [];
        for (let tag of list) {
            let div = ul.querySelector(`[name=coin-${tag}]`);
            var p = (async function({ rpc, uw, uid }) {
                var e = es.get(tag);
                try {
                    var resp = await rpc.call(uw, e.cid, { func: 'balanceOf', args: { owner: uid } }, { readmode: 'fast' });
                    if (resp.status === 'read') {
                        var value = resp.value;
                    } else {
                        var value = '?';
                    }
                } catch (err) {
                    console.error(err);
                    var value = '?';
                }
                if (selectedWalletCtx !== ctx) return;
                div.classList.remove('placeholder-glow');
                div.innerHTML = `<span class="me-2">${value}</span><span>${e.symbol}</span>`;
            })(ctx);
            ps.push(p);
        }
        await Promise.all(ps);
    }

    async function show_nfts(ctx) {
        var list = await kvs.getNFTList(chainTag);
        var es = new Map();
        var a = [];
        for (var tag of list) {
            var e = await kvs.getNFT(tag);
            es.set(tag, e);
            a.push(`
<li class="list-group-item">
<div class="row">
<div class="col text-truncate fw-bold">${e.name}</div>
</div>
<div class="row">
<div class="col-7 text-truncate placeholder-glow" name="nft-${tag}">
<span class="placeholder col-5 me-2"></span>
</div>
<div class="col-5 text-end">
(<span class="fw-light">${e.cid}</span>)
</div>
</div>
</li>`);
        }
        if (selectedWalletCtx !== ctx) return;
        var ul = root.querySelector('#nfts-pane ul');
        ul.innerHTML = a.join('');
        var ps = [];
        for (let tag of list) {
            let div = ul.querySelector(`[name=nft-${tag}]`);
            var p = (async function({ rpc, uw, uid }) {
                var e = es.get(tag);
                try {
                    var resp = await rpc.call(uw, e.cid, { func: 'balanceOf', args: { owner: uid } }, { readmode: 'fast' });
                    if (resp.status === 'read') {
                        var value = resp.value;
                    } else {
                        var value = '?';
                    }
                } catch (err) {
                    console.error(err);
                    var value = '?';
                }
                if (selectedWalletCtx !== ctx) return;
                div.classList.remove('placeholder-glow');
                div.innerHTML = `<span class="me-2">${value}</span><span>${e.symbol}</span><span class="fs-6"> &gt;</span>`;
                if (value > 0) {
                    div.parentElement.parentElement.onclick = () => show_nfts_list(ctx, value, e.cid);
                }
            })(ctx);
            ps.push(p);
        }
        await Promise.all(ps);
    }

    async function show_nfts_list(ctx, balanceOf, cid) {
        var balanceOf = Math.min(50, balanceOf); //TODO
        var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">保有するトークン一覧</h6>
<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
</div>
<div class="modal-body">
<ul class="list-group">
</ul>
</div>
</div>
</div>
</div>`);
        var a = [];
        for (let index = 0; index < balanceOf; index++) {
            a.push(`
<li class="list-group-item">
<div class="row">
<div class="col text-truncate placeholder-glow fw-bold" name="tokenId-${index}">
<span class="placeholder col-2 me-2"></span>
</div>
</div>
<div class="row">
<div class="col text-break placeholder-glow" name="tokenURI-${index}">
<span class="placeholder col-5 me-2"></span>
</div>
</div>
</li>`);
        }
        div.querySelector('.list-group').innerHTML = a.join('');
        var modal = show_modal(div);
        var { rpc, uw, uid } = ctx;
        var ps = [];
        for (let index = 0; index < balanceOf; index++) {
            var p = (async function() {
                var tokenId = '?';
                var tokenURI = '?';
                try {
                    var resp = await rpc.call(uw, cid, { func: 'tokenOfOwnerByIndex', args: { owner: uid, index } }, { readmode: 'fast' });
                    if (resp.status !== 'read') throw resp.value;
                    var tokenId = resp.value;
                    var resp = await rpc.call(uw, cid, { func: 'tokenURI', args: { tokenId } }, { readmode: 'fast' });
                    if (resp.status !== 'read') throw resp.value;
                    var tokenURI = resp.value;
                } catch (err) {
                    console.error(err);
                }
                if (selectedWalletCtx !== ctx) return;
                var d = div.querySelector(`[name=tokenId-${index}]`);
                d.classList.remove('placeholder-glow');
                d.innerHTML = `<span class="me-1 fw-light fs-7">Id:</span><span class="me-2">${tokenId}</span>`;
                var d = document.querySelector(`[name=tokenURI-${index}]`);
                d.classList.remove('placeholder-glow');
                d.innerHTML = `<span class="me-1 fw-light fs-7">URI:</span><span class="me-2 fs-7">${tokenURI}</span>`;
            })();
            ps.push(p);
        }
        await Promise.all(ps);
    }

    async function show_history(ctx) {
        var { rpc, uw, uid } = ctx;
        var ul = root.querySelector('#history-pane ul');
        try {
            var resp = await rpc.call(uw, 'c1query', { type: 'transactions', user: uid, details: ['argstr', 'valuestr'], limit: 100 });
            if (resp.status !== 'ok') {
                console.error(resp);
                return;
            }
        } catch (err) {
            console.error(err);
            return;
        }
        var a = [];
        for (var e of resp.value.list) {
            try {
                var { txno, callee, status, time, argstr, valuestr } = e;
                a.push(`
<li class="list-group-item">
<div class="row">
<div class="col-auto fs-7">${new Date(time).toLocaleString()}</div>
<div class="col-auto fs-7 text-end">${make_status_elem(status)}</div>
<div class="col fs-7 text-end">txno:${txno}</div>
</div>
<div class="row">
<div class="col text-truncate fw-bold">${make_id_elem(callee)}</div>
</div>
<div class="row">${make_args_elem(argstr)}</div>
<div class="row">${make_value_elem(valuestr)}</div>
</li>`);

            } catch (err) {
                console.error(err);
            }
        }
        ul.innerHTML = a.join('');

        function make_id_elem(a) {
            if (typeof a === 'string') {
                var id = a;
            } else if (Array.isArray(a)) {
                var [id, name] = a;
            } else {
                return '';
            }
            if (typeof name === 'string' && name && name !== id) {
                var b = name.split('@');
                if (b[0] === id) {
                    return `${id}(@${b[1]})`;
                } else {
                    return `${id}(${name})`;
                }
            }
            return id;
        }

        function make_status_elem(status) {
            switch (status) {
                case 'canceled':
                case 'aborted':
                case 'denied':
                case 'thrown':
                case 'error':
                case 'discord':
                    var color = 'red';
                    break;
                case 'ok':
                    var color = 'green';
                    break;
                default:
                    var color = 'gray';
                    break;
            }
            return `<font color="${color}">${status}</font>`
        }

        function make_args_elem(argstr) {
            var args = JSON.parse(argstr);
            var a = [];
            for (var name in args) {
                var v = args[name]
                a.push(`<div class="col-auto fs-7 text-truncate"><em>${name}</em> :${JSON.stringify(v)}</div>`);
            }
            return a.join('');
        }

        function make_value_elem(valuestr) {
            var value = JSON.parse(valuestr);
            if (!value) return '';
            return `<div class="col fs-7 text-truncate"><i class="bi bi-arrow-right ms-1 me-1"></i>${valuestr}</div>`;
        }

    }

    async function show_chains_modal() {
        var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">接続先の選択</h6>
<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
</div>
<div class="modal-body">
<ul class="list-group">
</ul>
</div>
</div>
</div>
</div>`);
        var selected = false;
        var lg = div.querySelector('.list-group');
        var list = await kvs.getChainList();
        for (let tag of list) {
            let e = await kvs.getChain(tag);
            let li = create_element(`
<li class="list-group-item">
<div class="row">
<div class="col text-break fw-bold">${e.name}</div>
</div>
<div class="row">
<div class="col text-truncate fs-7">${e.url}</div>
</div>
</li>`);
            lg.append(li);
            li.onclick = async e => {
                if (selected) return;
                selected = true;
                li.classList.add('active');
                await kvs.selectChain(tag);
                location.reload();
            };
        }
        show_modal(div);
    }
}
