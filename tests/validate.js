/**
 * tests/validate.js — lightweight syntax & export check for src/oldmilk.js.
 * Runs without any deps; works on Node 8+ / iOS 9.3.5 can't run Node.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');

var file = path.join(__dirname, '..', 'src', 'oldmilk.js');
var src = fs.readFileSync(file, 'utf8');
var ok = true;
var errors = [];

function canvas2d() {
  var attributes = {}, stack = [];
  var ctx = {
    globalAlpha: 1, draws: [], geometry: [],
    save: function () { stack.push({ alpha: this.globalAlpha, fill: this.fillStyle, stroke: this.strokeStyle }); },
    restore: function () { var saved = stack.pop(); this.globalAlpha = saved.alpha; this.fillStyle = saved.fill; this.strokeStyle = saved.stroke; },
    translate: function () {}, scale: function () {}, beginPath: function () {},
    moveTo: function () {}, lineTo: function () {},
    arc: function (x, y, radius) {
      assert.ok(radius >= 0, 'Canvas 2D ring radius must not be negative');
      this.geometry.push([x, y, radius]);
    },
    stroke: function () { this.draws.push({ alpha: this.globalAlpha, color: this.strokeStyle }); },
    fill: function () { this.draws.push({ alpha: this.globalAlpha, color: this.fillStyle }); },
    fillRect: function (x, y, w, h) {
      this.lastFill = [this.fillStyle, x, y, w, h];
      if (this.fillStyle.indexOf('rgba(0,0,0,') !== 0) this.draws.push({ alpha: this.globalAlpha, color: this.fillStyle });
    }
  };
  return {
    ctx: ctx, width: 10, height: 10,
    getContext: function (type) { return type === '2d' ? ctx : null; },
    setAttribute: function (name, value) { attributes[name] = value; },
    getAttribute: function (name) { return attributes[name] || null; }
  };
}

// 1. no ES6 features; strip comments first so documentation examples do not match
var syntaxSource = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/['"][^'"]*['"]/g, '');
if (/\b(let |const |=>|`.*`)/.test(syntaxSource)) {
  errors.push('FAIL: ES6 syntax detected (let/const/template literals/arrow)');
}

// 2. no WebGL2 references
if (/webgl2|getContext\(['"]webgl2['"]\)/.test(src)) {
  errors.push('FAIL: WebGL2 references found');
}

// 3. module.exports present
if (src.indexOf('module.exports') === -1 && src.indexOf('OldMilk') === -1) {
  errors.push('FAIL: No export for OldMilk');
}

// 4. parse in Node to confirm JS is valid (basic)
try {
  // stub minimal browser globals for static parse
  var vm = require('vm');
  var ctx = { self: {}, console: console, setTimeout: setTimeout, module: module, require: require };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  var om = ctx.OldMilk || ctx.module.exports;
  if (!om || typeof om.createVisualizer !== 'function') {
    errors.push('FAIL: OldMilk.createVisualizer not exported');
  } else {
    console.log('  ✓ OldMilk.createVisualizer() found');
  }
  // check presets exist
  var pres = om && om.PRESETS;
  if (!pres || Object.keys(pres).length < 3) {
    errors.push('FAIL: Less than 3 presets in OldMilk.PRESETS');
  } else {
    console.log('  ✓ ' + Object.keys(pres).length + ' presets registered');
  }
  var canvas = canvas2d(), viz = om.createVisualizer(canvas, { width: 640, height: 280 }), calls = 0;
  assert.strictEqual(canvas.width, 640);
  assert.strictEqual(canvas.height, 280);
  viz.setAudioSource({
    frequencyBinCount: 48,
    getByteFrequencyData: function (out) { calls++; for (var i = 0; i < out.length; i++) out[i] = 204; }
  });
  viz.setBands([-1, 0.03, 1.5]);
  viz.render(61);
  assert.strictEqual(calls, 0, 'Host bands must override the analyser');
  var bands = Array.prototype.slice.call(viz.getBands());
  assert.strictEqual(bands[0], 0);
  assert.ok(Math.abs(bands[16] - 0.03) < 0.000001);
  assert.strictEqual(bands[47], 1);
  viz.setBands(null); viz.render(61);
  assert.strictEqual(calls, 1, 'Releasing host bands must restore the analyser');
  assert.ok(Math.abs(viz.getBands()[0] - 0.8) < 0.000001);
  viz.setAudioSource(null);
  viz.render(5);
  bands = Array.prototype.slice.call(viz.getBands());
  var geometry = canvas.ctx.geometry.slice();
  canvas.ctx.geometry = [];
  viz.render(5);
  assert.deepStrictEqual(Array.prototype.slice.call(viz.getBands()), bands, 'Explicit time must reproduce synthetic bands');
  assert.deepStrictEqual(canvas.ctx.geometry, geometry.slice(-18), 'Explicit time must reproduce geometry');
  viz.render();
  assert.notDeepStrictEqual(Array.prototype.slice.call(viz.getBands()), bands, 'Omitted time must retain automatic advancement');
  viz.clear();
  assert.deepStrictEqual(canvas.ctx.lastFill, ['#000', 0, 0, 640, 280]);
  console.log('  ✓ Host bands, dimensions, explicit time, analyser fallback and clear');

  function brightness(name, input, time) {
    viz.loadPreset(name); viz.setBands(input);
    canvas.ctx.draws = [];
    viz.render(time);
    assert.strictEqual(canvas.ctx.globalAlpha, 1, 'Canvas state must be restored');
    return canvas.ctx.draws.reduce(function (sum, draw) { return sum + draw.alpha; }, 0) / canvas.ctx.draws.length;
  }
  var quiet = new Array(48).fill(0.03), peak = quiet.slice();
  for (var b = 0; b < 9; b++) peak[b] = 0.3;
  Object.keys(pres).forEach(function (name) {
    assert.ok(brightness(name, peak, 61) > brightness(name, quiet, 61) * 1.15, name + ' must visibly react to beat peaks');
    assert.ok(brightness(name, new Array(48).fill(0.8), 61) > brightness(name, new Array(48).fill(0.55), 61) * 1.05,
      name + ' must still react above the old activity ceiling');
  });
  brightness('Prismatic Hourglass Tunnel', new Array(48).fill(1), Math.PI * 1.5 / (0.9 * 1.4));
  console.log('  ✓ Every Canvas 2D preset reacts safely to low and full-scale peaks');

  function browser(manual) {
    var autoCanvas = canvas2d(), target = canvas2d(), frames = [];
    if (manual) autoCanvas.setAttribute('data-oldmilk-manual', '1');
    var context = {
      console: console, module: { exports: {} },
      requestAnimationFrame: function (cb) { frames.push(cb); },
      document: {
        readyState: 'complete',
        getElementById: function (id) { return id === 'target' ? target : autoCanvas; }
      }
    };
    context.window = context; context.self = context;
    vm.runInNewContext(src, context);
    return { context: context, frames: frames, target: target };
  }
  var host = browser(true);
  assert.strictEqual(host.frames.length, 0, 'Manual canvas must not start a competing loop');
  host.context.module.exports.createVisualizer('target', { width: 320, height: 180 });
  assert.strictEqual(host.target.width, 320, 'The requested canvas ID must be used');
  assert.strictEqual(host.target.getAttribute('data-oldmilk-inited'), '1');
  assert.strictEqual(host.frames.length, 0, 'createVisualizer must not start an internal loop');
  var standalone = browser(false);
  assert.strictEqual(standalone.frames.length, 1, 'Standalone auto-init must remain available');
  assert.ok(standalone.context.oldmilkViz);
  console.log('  ✓ Manual embedding avoids competing loops while standalone auto-init is preserved');
} catch (e) {
  errors.push('FAIL: JS parse/runtime error: ' + e.message);
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
} else {
  console.log('All checks passed.');
  process.exit(0);
}
