#!/bin/env node

'use strict';

var path = require('path');
var http = require('http');
var express = require('express');
var app = express();

var rootdir = path.resolve(__dirname, '..', 'src');

app.use(express.static(rootdir));

var server = http.createServer();
server.on('request', app);
server.listen(8001, 'localhost');
console.log('Server running at http://localhost:8001/');
console.log('Serving files from: ' + rootdir);
console.log('You can access index.html at http://localhost:8001/index.html');
