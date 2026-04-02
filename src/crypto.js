// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

function assert(cond) {
    if (!cond) throw new Error('ASSERT');
}

assert.equal = function(a, b) {
    assert(a === b);
};

assert.isString = function(a) {
    assert(typeof a === 'string');
};

assert.isSafeInteger = function(a) {
    assert(Number.isSafeInteger(a));
};

assert.isArrayBuffer = function(a) {
    assert(a instanceof ArrayBuffer);
};

assert.isUint8Array = function(a) {
    assert(a instanceof Uint8Array);
};

assert.isArray = function(a) {
    assert(Array.isArray(a));
};

function sleep(msec) {
    return new Promise(resolve => setTimeout(resolve, msec));
}

function uint8array_to_arraybuffer(a) {
    assert.isUint8Array(a);
    return a.buffer.slice(a.byteOffset, a.byteLength + a.byteOffset);
}

function encodeUTF8(str) { // intentionally ignores surrogate pair
    assert.isString(str);
    var bytes = new Uint8Array(str.length * 3);
    var j = 0;
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c <= 0x007F) {
            bytes[j++] = c;
        } else if (c <= 0x07FF) {
            bytes[j++] = (0xC0 + ((c >> 6) & 0x1F));
            bytes[j++] = (0x80 + (c & 0x3F));
        } else {
            bytes[j++] = (0xE0 + ((c >> 12) & 0x0F));
            bytes[j++] = (0x80 + ((c >> 6) & 0x3F));
            bytes[j++] = (0x80 + (c & 0x3F));
        }
    }
    return uint8array_to_arraybuffer(bytes.slice(0, j));
}

function decodeUTF8(bin) {
    assert.isArrayBuffer(bin);
    var bytes = new Uint8Array(bin);
    var list = [];
    var codes = [];
    for (var i = 0; i < bytes.length; i++) {
        var o1 = bytes[i];
        if ((o1 & 0x80) === 0) {
            var c = o1;
        } else if ((o1 & 0xE0) === 0xC0) {
            var o2 = bytes[++i];
            if ((o2 & 0xC0) !== 0x80) throw new Error(`unexpected byte at ${i}`);
            var c = ((o1 & 0x1F) << 6) + (o2 & 0x3F);
            if (c <= 0x007F) throw new Error(`unexpected byte at ${i}`);
        } else if ((o1 & 0xF0) === 0xE0) {
            var o2 = bytes[++i];
            if ((o2 & 0xC0) !== 0x80) throw new Error(`unexpected byte at ${i}`);
            var o3 = bytes[++i];
            if ((o3 & 0xC0) !== 0x80) throw new Error(`unexpected byte at ${i}`);
            var c = ((o1 & 0x0F) << 12) + ((o2 & 0x3F) << 6) + (o3 & 0x3F);
            if (c <= 0x07FF) throw new Error(`unexpected byte at ${i}`);
        } else {
            throw new Error(`unexpected byte at ${i}`);
        }
        codes.push(c);
        if (codes.length >= 512) {
            list.push(String.fromCharCode.apply(null, codes));
            codes = [];
        }
    }
    list.push(String.fromCharCode.apply(null, codes));
    return list.join('');
}

function concatArrayBuffer(x, y) {
    assert.isArrayBuffer(x);
    assert.isArrayBuffer(y);
    var a = new Uint8Array(x.byteLength + y.byteLength);
    a.set(new Uint8Array(x), 0);
    a.set(new Uint8Array(y), x.byteLength);
    return uint8array_to_arraybuffer(a);
}

function encodeBase64(bin) {
    assert.isArrayBuffer(bin);
    var b64 = btoa(Array.from(new Uint8Array(bin), x => String.fromCharCode(x)).join(''));
    return b64;
}

function decodeBase64(b64) {
    assert.isString(b64);
    var bin = Uint8Array.from(atob(b64), x => x.charCodeAt(0));
    return uint8array_to_arraybuffer(bin);
}

function getRandomBytes(len) {
    assert.isSafeInteger(len);
    var a = new Uint8Array(len);
    crypto.getRandomValues(a);
    return uint8array_to_arraybuffer(a);
}

async function getBytesByPBKDF2(password, salt, len) {
    assert.isString(password);
    assert.isArrayBuffer(salt);
    assert.isSafeInteger(len);
    var key = await crypto.subtle.importKey('raw', encodeUTF8(password), 'PBKDF2', false, ['deriveBits']);
    var algorithm = { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-512' };
    var bytes = await crypto.subtle.deriveBits(algorithm, key, len * 8);
    return bytes;
}

async function importAESKey(bytes) {
    assert.isArrayBuffer(bytes);
    var key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', true, ['encrypt', 'decrypt']);
    return key;
}

async function exportAESKey(key) {
    var bytes = await crypto.subtle.exportKey('raw', key);
    return bytes;
}

async function encryptAES(key, plain) {
    assert.isArrayBuffer(plain);
    var iv = getRandomBytes(16);
    var data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
    var coded = concatArrayBuffer(iv, data);
    return coded;
}

async function decryptAES(key, coded) {
    assert.isArrayBuffer(coded);
    var iv = coded.slice(0, 16);
    var data = coded.slice(16);
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return plain;
}

// Export functions for CommonJS (Node.js) environment (for Jest tests)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        assert,
        sleep,
        uint8array_to_arraybuffer,
        encodeUTF8,
        decodeUTF8,
        concatArrayBuffer,
        encodeBase64,
        decodeBase64,
        getRandomBytes,
        getBytesByPBKDF2,
        importAESKey,
        exportAESKey,
        encryptAES,
        decryptAES
    };
}
