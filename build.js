// Builds index.html with the bookmarklet embedded. Run: node build.js
const fs = require('fs');
let code = fs.readFileSync(__dirname + '/watcher.js', 'utf8');
code = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\n\s*/g, '\n').trim();
const href = 'javascript:' + encodeURIComponent(code);
const tpl = fs.readFileSync(__dirname + '/template.html', 'utf8');
fs.writeFileSync(__dirname + '/index.html', tpl.replace('__BOOKMARKLET__', href.replace(/"/g, '%22')));
console.log('index.html built, bookmarklet length', href.length);
