// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

function getURLParameterByName(name) {
    var url = location.href;
    var rex = new RegExp('[?&]' + name + '(?:=([^&#]*)|&|#|$)');
    var m = rex.exec(url);
    if (!m) return;
    if (!m[1]) return '';
    return decodeURIComponent(m[1].replace(/\+/g, ' '));
}

function timeoutCall(func, timeout) {
    return new Promise((resolve, reject) => {
        var tid = setTimeout(() => {
            tid = null;
            reject(new Error('timeout'));
        }, timeout);
        (async function() {
            try {
                resolve(await func());
            } catch (err) {
                reject(err);
            } finally {
                if (tid) clearTimeout(tid);
            }
        })();
    });
}

function extendCallWrapper(func) {
    var tid;
    return function(timeout) {
        if (tid) clearTimeout(tid);
        tid = setTimeout(func, timeout);
    };
}

function create_element(html) {
    var div = document.createElement('div');
    div.innerHTML = html;
    return div.children[0];
}

function show_modal(div) {
    var modal = new bootstrap.Modal(div);
    modal.show();
    div.addEventListener('hide.bs.modal', () => document.activeElement.blur()); // workaround for aria-hidden error
    div.addEventListener('hidden.bs.modal', () => div.remove());
    return modal;
}


function set_invalid(inp) {
    inp.classList.add('is-invalid');
    inp.oninput = () => inp.classList.remove('is-invalid');
}

function setup_invalid_tooltip(input) {
    var form = input.parentElement;
    var tooltip = form.querySelector('.invalid-tooltip');
    if (!tooltip) {
        var tooltip = form.parentElement.querySelector('.invalid-tooltip');
    }
    var ecw = extendCallWrapper(() => tooltip.classList.add('d-none'));
    input.oninput = () => set_invalid();

    function set_invalid(errmsg) {
        if (errmsg == null) {
            form.classList.remove('is-invalid');
            input.classList.remove('is-invalid');
        } else {
            form.classList.add('is-invalid');
            input.classList.add('is-invalid');
            tooltip.innerText = errmsg;
            if (errmsg === '') {
                tooltip.classList.add('d-none');
            } else {
                tooltip.classList.remove('d-none');
            }
            ecw(1500);
        }
    }
    return { set_invalid };
}

function add_password_form_control(e, label) {
    e.innerHTML = `
<div class="input-group has-validation">
<div class="form-floating">
<input type="password" class="form-control border-end-0" placeholder=".">
<label>${label}</label>
</div>
<div class="input-group-text border-start-0 bg-white">
<i class="bi bi-eye-slash-fill"></i>
</div>
<div class="invalid-tooltip"></div>
</div>`
    var form = e.querySelector('.form-floating');
    var input = e.querySelector('input');
    var eye = e.querySelector('i');

    eye.onclick = () => {
        eye.classList.toggle('bi-eye-slash-fill');
        eye.classList.toggle('bi-eye-fill');
        if (eye.classList.contains('bi-eye-fill')) {
            input.type = 'text';
        } else {
            input.type = 'password';
        }
    };

    var { set_invalid } = setup_invalid_tooltip(input);
    return { set_invalid, input, element: e };
}

async function show_confirm_dialog(msg, { cancelable } = {}) {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-body text-break"><p></div>
<div class="modal-footer">
<button name="ok" type="button" class="btn btn-primary" data-bs-dismiss="modal">確認</button>
</div>
</div>
</div>
</div>`);
    if (typeof msg === 'string') msg = [msg];
    assert(Array.isArray(msg));
    for (var m of msg) {
        if (!m) continue;
        var p = document.createElement('p');
        p.innerText = m;
        div.querySelector('.modal-body').append(p);
    }
    if (cancelable) {
        div.querySelector('.modal-footer').prepend(create_element(`<button type="button" class="btn btn-secondary" data-bs-dismiss="modal">中止</button>`));
    }
    show_modal(div);
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(false));
        div.querySelector('[name=ok]').onclick = () => resolve(true);
    });
}

async function show_yesno_dialog(msg) {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-body text-break"></div>
<div class="modal-footer">
<button name="no" type="button" class="btn btn-secondary" data-bs-dismiss="modal">いいえ</button>
<button name="yes" type="button" class="btn btn-primary" data-bs-dismiss="modal">はい</button>
</div>
</div>
</div>
</div>`);
    if (typeof msg === 'string') msg = [msg];
    assert(Array.isArray(msg));
    for (var m of msg) {
        var p = document.createElement('p');
        p.innerText = m;
        div.querySelector('.modal-body').append(p);
    }
    show_modal(div);
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve());
        div.querySelector('[name=no]').onclick = () => resolve('no');
        div.querySelector('[name=yes]').onclick = () => resolve('yes');
    });
}

function resize_handler() {
    var root = document.querySelector('#root-container');
    var cc = root.querySelector('[name=content-container]');
    cc.style.height = '0px';
    var h = root.offsetHeight;
    h += document.querySelector('#top-bar').offsetHeight;
    h += document.querySelector('#bottom-bar').offsetHeight;
    cc.style.height = (window.innerHeight - h) + 'px';
}

async function check_chain_and_wallet() {
    var list = await kvs.getChainList();
    if (list.length === 0) {
        await show_confirm_dialog('接続先ブロックチェーンが登録されていません');
        await show_add_chain_modal();
        var list = await kvs.getChainList();
        if (list.length === 0) {
            location.href = '?page=settings';
            return;
        }
    }
    var list = await kvs.getWalletList();
    if (list.length === 0) {
        await show_confirm_dialog('ウォレットがありません');
        await show_add_wallet_modal();
        var list = await kvs.getWalletList();
        if (list.length === 0) {
            location.href = '?page=settings';
            return;
        }
    }
}

function add_password_realtime_validation(password_form, confirm_form, options = {}) {
    const { requireCharacterValidation = false } = options;
    password_form.input.addEventListener('input', function() {
        var value = this.value;
        if (!value) {
            password_form.set_invalid();
            confirm_form.set_invalid();
            return;
        }
        if (value.length > 32) {
            password_form.set_invalid('長すぎます');
            confirm_form.set_invalid();
            return;
        }
        if (requireCharacterValidation && !/^[A-Za-z0-9-]+$/.test(value)) {
            password_form.set_invalid('使用できない文字が含まれています');
            confirm_form.set_invalid();
            return;
        }
        password_form.set_invalid();
        var confirm_value = confirm_form.input.value;
        if (confirm_value && value !== confirm_value) {
            confirm_form.set_invalid('一致しません');
        } else {
            confirm_form.set_invalid();
        }
    });
    confirm_form.input.addEventListener('input', function() {
        var confirm_value = this.value;
        var password_value = password_form.input.value;
        if (!confirm_value) {
            confirm_form.set_invalid();
            return;
        }
        if (password_value && password_value !== confirm_value) {
            confirm_form.set_invalid('一致しません');
        } else {
            confirm_form.set_invalid();
        }
    });
}

function add_single_password_realtime_validation(password_form, options = {}) {
    const { requireCharacterValidation = false, maxLength = 32 } = options;
    password_form.input.addEventListener('input', function() {
        var value = this.value;
        if (!value) {
            password_form.set_invalid();
            return;
        }
        if (value.length > maxLength) {
            password_form.set_invalid('長すぎます');
            return;
        }
        if (requireCharacterValidation && !/^[A-Za-z0-9-]+$/.test(value)) {
            password_form.set_invalid('使用できない文字が含まれています');
            return;
        }
        password_form.set_invalid();
    });
}
