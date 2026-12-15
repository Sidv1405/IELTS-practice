#!/usr/bin/env node

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const hostSource = fs.readFileSync(path.join(repoRoot, 'js/runtime/embeddedWindowHost.js'), 'utf8');

// Minimal DOM: elements with children, iframes whose contentWindow gets a new
// document on every navigation, and a body to hold the layers.
function createFakeDom(origin) {
    class FakeElement {
        constructor(tagName) {
            this.tagName = tagName.toUpperCase();
            this.children = [];
            this.parentNode = null;
            this.attributes = {};
            this.listeners = {};
            this.style = {};
            this.textContent = '';
        }
        setAttribute(name, value) { this.attributes[name] = String(value); }
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
        removeChild(child) {
            this.children = this.children.filter((item) => item !== child);
            child.parentNode = null;
            const discard = (node) => {
                if (typeof node.onRemoved === 'function') node.onRemoved();
                (node.children || []).forEach(discard);
            };
            discard(child);
            return child;
        }
        addEventListener(type, handler) { (this.listeners[type] = this.listeners[type] || []).push(handler); }
        dispatch(type) { (this.listeners[type] || []).forEach((handler) => handler({ type })); }
    }

    function createChildWindow(frame) {
        const childWindow = {
            closed: false,
            document: { id: 0 },
            location: {},
            close() { this.nativeCloseCalls = (this.nativeCloseCalls || 0) + 1; },
            focus() { }
        };
        let href = 'about:blank';
        Object.defineProperty(childWindow.location, 'href', {
            get() { return href; },
            set(value) { href = value; frame.navigations.push(value); childWindow.document = { id: frame.navigations.length }; }
        });
        return childWindow;
    }

    class FakeIFrame extends FakeElement {
        constructor() {
            super('iframe');
            this.navigations = [];
            this.contentWindow = createChildWindow(this);
            this.name = '';
        }
        set src(value) { this.contentWindow.location.href = value; }
        get src() { return this.contentWindow.location.href; }
        onRemoved() { this.contentWindow.closed = true; }
    }

    const body = new FakeElement('body');
    const document = {
        body,
        createElement(tagName) { return tagName === 'iframe' ? new FakeIFrame() : new FakeElement(tagName); }
    };
    return { document, body, location: { href: origin + '/index.html', origin } };
}

function loadHost({ native = true, appPlugin = null, confirmAnswer = true } = {}) {
    const origin = 'https://localhost';
    const dom = createFakeDom(origin);
    const nativeCalls = [];
    const intervals = new Set();
    const backListeners = [];
    const context = {
        console,
        URL,
        document: dom.document,
        location: dom.location,
        history: { backCalls: 0, back() { this.backCalls += 1; } },
        confirm() { context.confirmCalls = (context.confirmCalls || 0) + 1; return confirmAnswer; },
        setInterval(fn) { const id = { fn }; intervals.add(id); return id; },
        clearInterval(id) { intervals.delete(id); },
        open(...args) { nativeCalls.push(args); return { native: true }; }
    };
    if (native) {
        const plugins = {};
        if (appPlugin !== false) {
            plugins.App = Object.assign({
                addListener(eventName, handler) { backListeners.push({ eventName, handler }); },
                exitApp() { context.exitCalls = (context.exitCalls || 0) + 1; }
            }, appPlugin || {});
        }
        context.Capacitor = { isNativePlatform: () => true, Plugins: plugins };
    }
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(hostSource, context, { filename: 'embeddedWindowHost.js' });
    const tick = () => intervals.forEach((id) => id.fn());
    return { context, dom, nativeCalls, intervals, backListeners, tick };
}

test('does nothing in a normal browser', () => {
    const { context, nativeCalls } = loadHost({ native: false });
    assert.strictEqual(context.EmbeddedWindowHost.isActive(), false);
    const result = context.open('exam.html', 'exam_1');
    assert.deepStrictEqual(result, { native: true });
    assert.strictEqual(nativeCalls.length, 1);
});

test('opens same-origin pages in a full-screen layer and returns its window', () => {
    const { context, dom, nativeCalls } = loadHost();
    assert.strictEqual(context.EmbeddedWindowHost.isActive(), true);
    const examWindow = context.open('assets/exam.html?id=1', 'exam_1', 'width=1200');
    assert.strictEqual(nativeCalls.length, 0);
    assert.strictEqual(dom.body.children.length, 1);
    const frame = dom.body.children[0].children[1];
    assert.strictEqual(frame.tagName, 'IFRAME');
    assert.strictEqual(examWindow, frame.contentWindow);
    assert.strictEqual(frame.name, 'exam_1');
    assert.deepStrictEqual(frame.navigations, ['https://localhost/assets/exam.html?id=1']);
    assert.strictEqual(examWindow.opener, vm.runInContext('window', context), 'the page finds its host through opener');
});

test('reuses a named layer and navigates it, like a named window', () => {
    const { context, dom } = loadHost();
    const reserved = context.open('about:blank', 'exam_2');
    const frame = dom.body.children[0].children[1];
    assert.deepStrictEqual(frame.navigations, []);
    const again = context.open('assets/exam.html', 'exam_2');
    assert.strictEqual(again, reserved);
    assert.strictEqual(dom.body.children.length, 1);
    assert.deepStrictEqual(frame.navigations, ['https://localhost/assets/exam.html']);
    context.open('assets/other.html', '_blank');
    context.open('assets/other.html', '_blank');
    assert.strictEqual(dom.body.children.length, 3, '_blank always gets a new layer');
});

test('sends other sites and _self to the native open', () => {
    const { context, nativeCalls, dom } = loadHost();
    context.open('https://example.org/help', 'help');
    context.open('assets/exam.html', '_self');
    assert.strictEqual(nativeCalls.length, 2);
    assert.strictEqual(dom.body.children.length, 0);
});

test('close() from the page removes the layer and marks the window closed', () => {
    const { context, dom, intervals, tick } = loadHost();
    const examWindow = context.open('assets/exam.html', 'exam_3');
    tick();
    examWindow.close();
    assert.strictEqual(dom.body.children.length, 0);
    assert.strictEqual(examWindow.closed, true);
    assert.strictEqual(intervals.size, 0);
    assert.strictEqual(context.EmbeddedWindowHost.count(), 0);
});

test('each new document gets the patch once, so a page guard is not overwritten', () => {
    const { context, tick } = loadHost();
    const examWindow = context.open('assets/exam.html', 'exam_4');
    tick();
    const guard = () => 'guarded';
    examWindow.close = guard;
    tick();
    assert.strictEqual(examWindow.close, guard);
    examWindow.location.href = 'https://localhost/assets/next.html';
    tick();
    assert.notStrictEqual(examWindow.close, guard, 'the next document is patched again');
});

test('the close button closes without asking', () => {
    const { context, dom } = loadHost();
    context.open('assets/exam.html', 'exam_5');
    const button = dom.body.children[0].children[0].children[0];
    button.dispatch('click');
    assert.strictEqual(dom.body.children.length, 0);
    assert.strictEqual(context.confirmCalls || 0, 0);
});

test('the back button asks, then closes the top layer', () => {
    const declined = loadHost({ confirmAnswer: false });
    assert.strictEqual(declined.backListeners[0].eventName, 'backButton');
    declined.context.open('assets/exam.html', 'exam_6');
    declined.backListeners[0].handler({ canGoBack: false });
    assert.strictEqual(declined.dom.body.children.length, 1);

    const accepted = loadHost();
    accepted.context.open('assets/a.html', 'a');
    accepted.context.open('assets/b.html', 'b');
    accepted.backListeners[0].handler({ canGoBack: false });
    assert.strictEqual(accepted.dom.body.children.length, 1);
    assert.strictEqual(accepted.dom.body.children[0].children[1].name, 'a');
});

test('the back button keeps the usual behaviour when no layer is open', () => {
    const { context, backListeners } = loadHost();
    backListeners[0].handler({ canGoBack: true });
    assert.strictEqual(context.history.backCalls, 1);
    backListeners[0].handler({ canGoBack: false });
    assert.strictEqual(context.exitCalls, 1);
});

test('window.open inside a layer opens another layer, and _self stays in the layer', () => {
    const { context, dom, tick, nativeCalls } = loadHost();
    const examWindow = context.open('assets/exam/page.html', 'exam_7');
    tick();
    examWindow.open('notes.html', 'notes');
    assert.strictEqual(dom.body.children.length, 2);
    assert.deepStrictEqual(dom.body.children[1].children[1].navigations, ['https://localhost/assets/exam/notes.html']);
    examWindow.open('next.html', '_self');
    assert.deepStrictEqual(dom.body.children[0].children[1].navigations.slice(-1), ['https://localhost/assets/exam/next.html']);
    examWindow.open('https://example.org/', '_top');
    assert.strictEqual(nativeCalls.length, 1);
});
