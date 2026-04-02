// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

async function show_proxy(qrd) {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'Proxy';
    document.querySelector('#bottom-bar').classList.remove('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="row justify-content-between pt-3 pb-2">
<div class="col-auto">
ウォレットを委託します
</div>
<div class="col-auto">
<button type="button" class="btn btn-outline-secondary" name="scan">
<i class="bi bi-qr-code-scan" style="font-size:1.5rem;"></i>
</button>
</div>
</div>
<div name="content-container" class="container overflow-y-scroll overflow-x-hidden">
<form novalidate class="pt-3">
<div class="form-floating mb-2">
<select class="form-select" name="chain"></select>
<label>Chain</label>
</div>
<div class="form-floating mb-2">
<select class="form-select" name="trustor"></select>
<label>Trustor</label>
</div>
<div class="form-floating mb-2">
<input type="text" name="trustee" class="form-control" maxlength="64" placeholder=".">
<label>Trustee Address</label>
<div class="invalid-tooltip"></div>
</div>
<div class="form-floating mb-2">
<input type="datetime-local" name="expiry" class="form-control" placeholder=".">
<label>Expiry</label>
<div class="invalid-tooltip"></div>
</div>
<div class="position-relative mb-2">
<label>Access</label>
<textarea name="access" class="form-control" rows="3" placeholder="{ JSON format }"></textarea>
<div class="invalid-tooltip"></div>
</div>
<div class="row pt-2 justify-content-between">
<div class="col-auto">
<div class="form-check form-switch">
<input class="form-check-input" type="checkbox" role="switch" name="storage_read_only">
<label>Storage: Read Only</label>
</div>
<div class="form-check form-switch">
<input class="form-check-input" type="checkbox" role="switch" name="write_tx_once">
<label>Write-Tx-Once</label>
</div>
<div class="form-check form-switch">
<input class="form-check-input" type="checkbox" role="switch" name="multisig">
<label>Multisig</label>
</div>
</div>
<div class="col-auto align-self-end">
<button type="button" class="btn btn-primary" name="ok">送信</button>
</div>
</div>
</div>
</form>
</div>`;
    var chain = root.querySelector('[name=chain]');
    var trustor = root.querySelector('[name=trustor]');
    var trustee = root.querySelector('[name=trustee]');
    var trustee_form = setup_invalid_tooltip(trustee);
    var expiry = document.querySelector('[name=expiry]');
    var expiry_form = setup_invalid_tooltip(expiry);
    var access = root.querySelector('[name=access]');
    var access_form = setup_invalid_tooltip(access);
    
    expiry.addEventListener('input', function() {
        var value = this.value.trim();
        
        if (!value) {
            expiry_form.set_invalid();
            return;
        }
        
        var timestamp = Date.parse(value);
        if (!Number.isSafeInteger(timestamp)) {
            expiry_form.set_invalid('有効な日時を入力してください');
            return;
        }
        
        expiry_form.set_invalid();
    });
    
    trustee.addEventListener('input', function() {
        var value = this.value.trim();
        
        if (!value) {
            trustee_form.set_invalid();
            return;
        }
        
        if (!api.isValidWalletAddressFormat(value)) {
            trustee_form.set_invalid('アドレスの形式が不正です');
            return;
        }
        
        trustee_form.set_invalid();
    });
    
    access.addEventListener('input', function() {
        var value = this.value.trim();
        
        if (!value) {
            access_form.set_invalid();
            return;
        }
        
        try {
            var access_obj = JSON.parse(value);
            check_access(access_obj);
            access_form.set_invalid();
        } catch (err) {
            if (err.name === 'SyntaxError') {
                access_form.set_invalid('JSON形式で入力してください');
            } else {
                access_form.set_invalid(String(err));
            }
        }
    });
    
    var chainsMap = new Map();
    var list = await kvs.getChainList();
    var a = [];
    for (var tag of list) {
        var e = await kvs.getChain(tag);
        a.push(`<option value="${tag}">C#${tag}: ${e.name}</option>`);
        chainsMap.set(e.chainID, tag);
    }
    chain.innerHTML = a.join('');
    var trustorsMap = new Map();
    var list = await kvs.getWalletList();
    var a = [];
    for (var tag of list) {
        var e = await kvs.getWallet(tag);
        a.push(`<option value="${tag}">W#${tag}: ${e.name}</option>`);
        trustorsMap.set(e.address, tag);
    }
    trustor.innerHTML = a.join('');
    resize_handler();
    if (qrd) {
        chain.selectedIndex = -1;
        trustor.selectedIndex = -1;
        if ('chainID' in qrd) {
            chain.value = chainsMap.get(qrd.chainID);
        }
        if ('trustor' in qrd) {
            trustor.value = trustorsMap.get(qrd.trustor);
        }
        if ('trustee' in qrd) {
            trustee.value = qrd.trustee;
        }
        if ('expiry' in qrd) {
            expiry.valueAsNumber = (qrd.expiry - new Date(qrd.expiry).getTimezoneOffset() * 60000);
        }
        if ('access' in qrd) {
            access.value = JSON.stringify(qrd.access);
        }
        if ('mode' in qrd) {
            if (qrd.mode & 1) root.querySelector('[name=storage_read_only]').checked = true;
            if (qrd.mode & 2) root.querySelector('[name=write_tx_once]').checked = true;
            if (qrd.mode & 4) root.querySelector('[name=multisig]').checked = true;
        }
    }
    root.querySelector('[name=scan]').onclick = () => {
        show_proxy_scan({ chainsMap, trustorsMap });
    };
    root.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var chainTag = +chain.value;
        var trustorTag = +trustor.value;
        var storage_read_only = document.querySelector('[name=storage_read_only]').checked;
        var write_tx_once = document.querySelector('[name=write_tx_once]').checked;
        var multisig = document.querySelector('[name=multisig]').checked;
        if (!chainTag) {
            set_invalid(chain);
            return;
        }
        if (!trustorTag) {
            set_invalid(trustor);
            return;
        }
        if (!trustee.value) {
            trustee_form.set_invalid('入力してください');
            return;
        }
        var args = {};
        args.addr = trustee.value;
        if (!api.isValidWalletAddressFormat(args.addr)) {
            trustee_form.set_invalid('アドレスの形式が不正です');
            return;
        }
        args.expiry = Date.parse(expiry.value);
        if (!Number.isSafeInteger(args.expiry)) {
            set_invalid(expiry);
            return;
        }
        try {
            args.access = JSON.parse(access.value);
        } catch (err) {
            access_form.set_invalid('JSON形式で入力してください');
            return;
        }
        try {
            check_access(args.access);
        } catch (err) {
            access_form.set_invalid(err);
            return;
        }
        args.mode = [];
        if (storage_read_only) args.mode.push('storage_read_only');
        if (write_tx_once) args.mode.push('write_tx_once');
        if (multisig) args.mode.push('multisig');
        var origButtonLabel = button.innerText;
        button.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
        button.disabled = true;
        try {
            var { chainID, url } = await kvs.getChain(chainTag);
            var { strgf, address, type } = await kvs.getWallet(trustorTag);
            if (type === 'eth') {
                var uw = await api.importSigningWallet('esth', { external: 'eth', address });
            } else {
                var uw = await api.parseUnlockedWalletFile(strgf);
            }
            var rpc = new api.RPC(chainID);
            rpc.connect(url);
            var resp = await rpc.call(uw, 'c1walletproxy', args);
            if (resp.status === 'ok') {
                await kvs.Log('api', [`Wallet Proxy`, ` to ${trustee.value}`], `C#${chainTag},W#${trustorTag}`);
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

function check_access(access) {
    if (!(access && typeof access === 'object')) throw 'access: not an object';
    for (var r of Object.keys(access)) {
        if (!['read_tx', 'write_tx', 'query', 'attachment', 'storage'].includes(r)) throw 'invalid property: access.' + r;
        var acl = access[r];
        if (acl === 'unlimited' || api.getTypeofId(acl) === 'tx') continue;
        if (!Array.isArray(acl)) throw 'non-array access.' + r;
        if (!(acl.length <= 10)) throw 'too long access.' + r;
        for (var e of acl) {
            if (api.isUnifiedName(e)) continue;
            var type = api.getTypeofId(e);
            switch (type) {
                case 'contract':
                case 'domain':
                case 'group':
                    break;
                default:
                    throw `invalid acl element: access.${r}: ${e}`;
            }
        }
    }
}

async function show_proxy_scan({ chainsMap, trustorsMap }) {
    var { default: jsQR } = await import('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm');
    document.querySelector('#top-bar [name=subtitle]').innerText = 'ProxyScan';
    document.querySelector('#bottom-bar').classList.remove('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div name="content-container" class="container overflow-y-scroll overflow-x-hidden">
<div class="row justify-content-between pt-3 pb-2">
<div class="col-auto">
QRコード読み取り
</div>
<div class="col-auto">
<button type="button" class="btn-close"name="cancel"></button>
</div>
</div>
<div style="position: relative;">
  <canvas></canvas>
  <div name="error" style="position:absolute;top:0px;padding:10px;width:100%;color:red;overflow-wrap:break-word;"></div>
</div>
<div class="position-relative mb-2">
<label>Code</label>
<textarea name="code" class="form-control" rows="3"></textarea>
<div class="invalid-tooltip"></div>
</div>
カメラが立ち上がらない場合は、別のQRリーダでQRコードを読み取り、上のエリアに貼り付けてください。
</div>
`;
    var closed;
    var canvas = root.querySelector('canvas');
    var canvasCtx = canvas.getContext('2d', { willReadFrequently: true });
    var codearea = root.querySelector('[name=code]');
    var codearea_form = setup_invalid_tooltip(codearea);
    var w = codearea.offsetWidth;
    canvas.width = w;
    canvas.height = w;
    canvasCtx.fillRect(0, 0, w, w);
    drawRect({ topLeftCorner: { x: 0, y: 0 }, topRightCorner: { x: w, y: 0 }, bottomRightCorner: { x: w, y: w }, bottomLeftCorner: { x: 0, y: w } });
    try {
        var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch (err) {
        console.error(err);
        root.querySelector('[name=error]').innerText = err;
        return;
    }
    var video = document.createElement('video');
    video.srcObject = stream;
    video.setAttribute('playsinline', true);
    video.play();
    video.onloadeddata = rescan;
    resize_handler();

    root.querySelector('[name=cancel]').onclick = () => {
        location.reload();
    };

    codearea.oninput = () => {
        if (closed) return;
        var qrd = validate_qr_data(codearea.value);
        if (qrd) {
            closed = true;
            if (video) video.pause();
            if (stream) stream.getTracks().forEach(t => t.stop());
            show_proxy(qrd);
        }
    };

    function rescan() {
        if (closed) return;
        setTimeout(() => requestAnimationFrame(rescan1), 200);
    }

    function rescan1() {
        if (closed) return;
        try {
            var w = canvas.width;
            canvasCtx.drawImage(video, 0, 0, w, w, 0, 0, w, w);
            var imageData = canvasCtx.getImageData(0, 0, w, w);
            var code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
            if (!code) return;
            drawRect(code.location);
            codearea.value = code.data;
            codearea.dispatchEvent(new Event('input'));
        } finally {
            rescan();
        }
    }

    function drawLine(begin, end) {
        canvasCtx.beginPath();
        canvasCtx.moveTo(begin.x, begin.y);
        canvasCtx.lineTo(end.x, end.y);
        canvasCtx.lineWidth = 2;
        canvasCtx.strokeStyle = 'red';
        canvasCtx.stroke();
    }

    function drawRect(cl) {
        drawLine(cl.topLeftCorner, cl.topRightCorner);
        drawLine(cl.topRightCorner, cl.bottomRightCorner);
        drawLine(cl.bottomRightCorner, cl.bottomLeftCorner);
        drawLine(cl.bottomLeftCorner, cl.topLeftCorner);
    }

    function validate_qr_data(text) {
        try {
            var qrd = JSON.parse(text);
            if (!(qrd && typeof qrd === 'object')) throw 'not an object';
            for (var p of Object.keys(qrd)) {
                switch (p) {
                    case 'ver':
                        if (!['1.0'].includes(qrd.ver)) throw 'invalid ver';
                        break;
                    case 'chainID':
                        if (typeof qrd.chainID !== 'string') throw 'invalid chainID';
                        if (!chainsMap.has(qrd.chainID)) throw 'chainID not found';
                        break;
                    case 'trustor':
                        if (!api.isValidWalletAddressFormat(qrd.trustor)) throw 'invalid trustor';
                        if (!trustorsMap.has(qrd.trustor)) throw 'trustor not found';
                        break;
                    case 'trustee':
                        if (!api.isValidWalletAddressFormat(qrd.trustee)) throw 'invalid trustee';
                        break;
                    case 'expiry':
                        if (!Number.isSafeInteger(qrd.expiry)) throw 'invalid expiry';
                        break;
                    case 'access':
                        check_access(qrd.access);
                        break;
                    case 'mode':
                        if (!(Number.isSafeInteger(qrd.mode) && 0 <= qrd.mode && qrd.mode <= 7)) throw 'invalid mode';
                        break;
                    default:
                        throw `invalid property: ${p}`;
                }
            }
            if (!qrd.ver) throw 'ver not specified';
            if (!qrd.trustee) throw 'trustee not specified';
        } catch (err) {
            console.log(err);
            codearea_form.set_invalid(err);
            return;
        }
        return qrd;
    }
}
