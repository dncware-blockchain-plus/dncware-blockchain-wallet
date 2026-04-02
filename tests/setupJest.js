// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

// Jest setup for Node.js environment tests
const fs = require('fs');
const path = require('path');

// Setup global variables for localStorage and sessionStorage mock
global._local_store = new Map();
global._session_store = new Map();

global.localStorage = {
    setItem: function(k, v) { global._local_store.set(k, v); },
    getItem: function(k) { return global._local_store.get(k); },
    removeItem: function(k) { return global._local_store.delete(k); },
    clear: function() { global._local_store.clear(); }
};

global.sessionStorage = {
    setItem: function(k, v) { global._session_store.set(k, v); },
    getItem: function(k) { return global._session_store.get(k); },
    removeItem: function(k) { return global._session_store.delete(k); },
    clear: function() { global._session_store.clear(); }
};

// Load source files using CommonJS require for better coverage support
const srcPath = path.join(__dirname, '..', 'src');

// Load crypto.js (has its own assert functions)
const cryptoModule = require(path.join(srcPath, 'crypto.js'));
Object.assign(global, cryptoModule);

// Load kvs.js (contains assert and KVS, depends on crypto functions)
const kvsModule = require(path.join(srcPath, 'kvs.js'));
Object.assign(global, kvsModule);