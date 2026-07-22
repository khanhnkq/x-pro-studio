const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

class MockEvent {
  constructor(type, init = {}) {
    this.type = type;
    Object.assign(this, init);
  }
}

class MockDataTransfer {
  constructor() {
    this.data = new Map();
  }

  setData(type, value) {
    this.data.set(type, value);
  }

  getData(type) {
    return this.data.get(type) || '';
  }
}

class MockClipboardEvent extends MockEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.clipboardData = init.clipboardData;
  }
}

class MockInputEvent extends MockEvent {}

function loadHelpers() {
  const scriptPath = path.join(__dirname, '..', 'content', 'ai-reply-injector.js');
  const source = fs.readFileSync(scriptPath, 'utf8').replace(
    /\}\)\(\);\s*$/,
    'globalThis.__xproTest = { cleanGeneratedReply, removeExactRepeatedReply, insertTextIntoXEditor };})();'
  );

  const context = {
    console,
    Event: MockEvent,
    InputEvent: MockInputEvent,
    ClipboardEvent: MockClipboardEvent,
    DataTransfer: MockDataTransfer,
    MutationObserver: class {},
    requestAnimationFrame: (callback) => callback(),
    document: {
      readyState: 'loading',
      addEventListener() {},
      dispatchEvent() {},
      execCommand() {
        throw new Error('Deprecated execCommand must not be used');
      }
    },
    window: {
      addEventListener() {},
      getSelection() {
        return null;
      }
    }
  };

  vm.runInNewContext(source, context);
  return context.__xproTest;
}

const helpers = loadHelpers();

test('collapses a substantial reply repeated exactly twice', () => {
  const reply = 'Security teams need faster models to keep up with vulnerability discovery.';
  assert.equal(helpers.removeExactRepeatedReply(reply + reply), reply);
  assert.equal(helpers.removeExactRepeatedReply(`${reply}\n${reply}`), reply);
});

test('preserves a normal generated reply', () => {
  const reply = 'Fast discovery only helps when remediation can keep pace.';
  assert.equal(helpers.removeExactRepeatedReply(reply), reply);
});

test('cleans model formatting without changing normal reply text', () => {
  assert.equal(
    helpers.cleanGeneratedReply('```text\n"Specific fixes beat generic security promises."\n```'),
    'Specific fixes beat generic security promises.'
  );
});

test('caps replies at the configured X-safe length', () => {
  const reply = `${'practical context '.repeat(30)}final thought`;
  const cleaned = helpers.cleanGeneratedReply(reply);

  assert.ok(Array.from(cleaned).length <= 260);
  assert.ok(cleaned.endsWith('…'));
});

test('inserts one copy through the controlled editor paste handler', async () => {
  const events = [];
  const editor = {
    innerText: '',
    textContent: '',
    matches: () => true,
    focus() {},
    dispatchEvent(event) {
      events.push(event.type);
      if (event.type === 'paste') {
        this.innerText = event.clipboardData.getData('text/plain');
      }
      return true;
    }
  };

  const inserted = await helpers.insertTextIntoXEditor(editor, 'One generated reply');

  assert.equal(inserted, true);
  assert.equal(editor.innerText, 'One generated reply');
  assert.deepEqual(events, ['paste']);
});
