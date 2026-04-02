// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

async function show_initialize() {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'Initialize';
    document.querySelector('#bottom-bar').classList.add('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="row pt-3 pb-2">
<div class="col">
ウォレットアプリの初期化について
</div>
</div>
<div class="row">
<div class="col ms-3 me-3">
アプリに格納された情報は、ユーザーのみが知るパスワードで保護されています。
アプリを開くには、そのパスワードが必要です。パスワードを忘れてしまった場合、アプリを開くことはできません。
アプリの情報はサーバーには保存されず、ブラウザのローカルストレージ（サイトデータ）に保存されます。
ブラウザのローカルストレージを削除すると、アプリを開くことができなくなります。
アプリを初めて使用する際には、パスワードを指定して初期化を行います。
</div>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">次へ</button>
</div>
</div>`;
    root.querySelector('[name=cancel]').onclick = () => location.reload();
    await new Promise(resolve => root.querySelector('[name=ok]').onclick = resolve);
    root.innerHTML = `
<div class="row pt-3 pb-2">
<div class="col">
ウォレットアプリを初期化します
</div>
</div>
<div class="row">
<div class="col ms-3 me-3">
アプリを初期化するパスワードを入力します。
パスワードに使用できる文字は英数字とハイフンのみです。
</div>
</div>
<form novalidate onsubmit="return false">
<input type="text" class="form-control d-none" value="wallet-password">
<div name="password" class="row pt-3 pb-4"></div>
<div name="confirm" class="row pb-4"></div>
<div class="row">
<div class="col ms-3 me-3">
アプリを初期化すると元に戻せません。
</div>
</div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="cancel" class="btn btn-secondary">中止</button>
</div>
<div class="col-auto">
<button type="button" name="ok" class="btn btn-danger">初期化</button>
</div>
</div>
</form>`;
    var password_form = add_password_form_control(root.querySelector('[name=password]'), 'パスワードを入力してください');
    var confirm_form = add_password_form_control(root.querySelector('[name=confirm]'), '同じパスワードを再入力してください');
    
    add_password_realtime_validation(password_form, confirm_form, { requireCharacterValidation: true });
    root.querySelector('[name=cancel]').onclick = () => location.reload();
    root.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var password_value = password_form.input.value;
        if (!(password_value.length > 0)) {
            password_form.set_invalid('入力してください');
            return;
        }
        if (!(password_value.length <= 32)) {
            password_form.set_invalid('長すぎます');
            return;
        }
        if (!/^[A-Za-z0-9-]+$/.test(password_value)) {
            password_form.set_invalid('使用できない文字が含まれています');
            return;
        }
        var confirm_value = confirm_form.input.value;
        if (password_value !== confirm_value) {
            confirm_form.set_invalid('一致しません');
            return;
        }
        button.disabled = true;
        if (await show_confirm_dialog('本当にアプリを初期化しますか？', { cancelable: true })) {
            await kvs.load(password_value, 'initialize');
            for (const chain of cfg_default_chain) {
                await kvs.addChain(chain);
            }
            await show_confirm_dialog('アプリの初期化が完了しました。');
        }
        location.href = '?page=settings';
    };
}

async function show_login() {
    document.querySelector('#top-bar [name=subtitle]').innerText = 'Login';
    document.querySelector('#bottom-bar').classList.add('d-none');
    var root = document.querySelector('#root-container');
    root.innerHTML = `
<div class="row pt-3 pb-2">
<div class="col">
ウォレットアプリを開きます
</div>
</div>
<form novalidate onsubmit="return false">
<input type="text" class="form-control d-none" value="wallet-password">
<div name="password" class="row pt-3 pb-4"></div>
<div class="row pt-3 justify-content-end">
<div class="col-auto">
<button type="button" name="ok" class="btn btn-primary">開く</button>
</div>
</div>
</form>
<div class="row pt-3 pb-2">
<div class="col-auto">
<a name="forget" class="">パスワードを忘れました</a>
</div>
</div>`;
    var password_form = add_password_form_control(root.querySelector('[name=password]'), 'パスワードを入力してください');
    root.querySelector('[name=forget]').onclick = show_initialize;
    root.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
        var password_value = password_form.input.value;
        if (!(password_value.length > 0)) {
            password_form.set_invalid('入力してください');
            return;
        }
        button.disabled = true;
        try {
            await kvs.load(password_value, 'open');
        } catch (err) {
            console.error(err);
            password_form.set_invalid('パスワードが違います');
            button.disabled = false;
            return;
        }
        location.reload();
    };
}

async function show_change_password_modal() {
    var div = create_element(`
<div class="modal fade" data-bs-backdrop="static" tabindex="-1">
<div class="modal-dialog modal-dialog-centered">
<div class="modal-content">
<div class="modal-header">
<h6 class="modal-title">アプリのパスワードを変更</h6>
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
<button type="button" name="ok" class="btn btn-danger">変更</button>
</div>
</div>
</div>
</div>
</div>
</div>`);
    var password_form = add_password_form_control(div.querySelector('[name=password]'), '変更後のパスワードを入力してください');
    var confirm_form = add_password_form_control(div.querySelector('[name=confirm]'), '同じパスワードを再入力してください');
    
    add_password_realtime_validation(password_form, confirm_form);
    var modal = show_modal(div);
    div.querySelector('[name=ok]').onclick = async event => {
        var button = event.currentTarget;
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
        try {
            await kvs.load(password_value, 'change password');
        } catch (err) {
            console.error(err);
            password_form.set_invalid('パスワードが違います');
            button.disabled = false;
            return;
        }
        confirm = show_confirm_dialog('パスワードを変更しました');
        modal.hide();
        sessionStorage.clear();
        location.reload();
    };
    var confirm;
    return new Promise(resolve => {
        div.addEventListener('hidden.bs.modal', () => resolve(confirm));
    });
}
