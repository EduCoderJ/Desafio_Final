const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { isUuid } = require('../dist/learning');

test('respostas no celular pela rede local geram IDs válidos sem crypto.randomUUID', () => {
  const sandbox = {
    window: {}, location: { origin: 'http://192.0.2.1:3000' },
    localStorage: { removeItem() {} }, sessionStorage: { removeItem() {} },
    crypto: { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) },
  };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../../frontend/js/shared.js'), 'utf8'), sandbox);
  const ids = Array.from({ length: 20 }, () => sandbox.window.GIE.newRequestId());
  assert.ok(ids.every(isUuid)); assert.equal(new Set(ids).size, ids.length);
});
