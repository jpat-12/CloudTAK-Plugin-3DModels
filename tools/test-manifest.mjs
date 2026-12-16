// Tests for the models.json checks (lib/manifest-schema.ts). Node 22.18+ runs the .ts directly.
//
//   node --test tools/test-manifest.mjs
//
// The same fixtures are what schema/models.schema.json should accept and reject: keep the
// "valid" / "invalid" lists in step with both files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkManifest, checkEntry, DEFAULT_MAX_MODEL_BYTES } from '../lib/manifest-schema.ts';

const base = { id: 'hq', url: 'hq.glb', placement: { lat: 39.18, lon: -86.52 } };

export const valid = [
    base,
    { ...base, name: 'HQ', description: 'x', recenter: false, ground: 'lowest', unlit: false, flyToZoom: 18 },
    { ...base, placement: { lat: -90, lon: 180, heading: 270, scale: 0.5, altitude: -3, clampToTerrain: false } },
    { ...base, attribution: { title: 'T', author: 'A', url: 'https://example.org', license: 'CC BY 4.0', licenseUrl: 'https://example.org/l', changes: 'c' } }
];

export const invalid = [
    [{ ...base, id: undefined }, /id is required/],
    [{ ...base, id: 'has space' }, /id is required/],
    [{ ...base, id: 'local-x' }, /must not start with "local-"/],
    [{ ...base, url: '' }, /url is required/],
    [{ ...base, placement: undefined }, /placement is required/],
    [{ ...base, placement: { lat: 39 } }, /placement\.lon is required/],
    [{ ...base, placement: { lat: '39.1', lon: 1 } }, /placement\.lat must be a number from -90 to 90, got "39\.1"/],
    [{ ...base, placement: { lat: 91, lon: 1 } }, /placement\.lat must be a number from -90 to 90/],
    [{ ...base, placement: { lat: 1, lon: 1, scale: 0 } }, /placement\.scale must be a number above 0/],
    [{ ...base, placement: { lat: 1, lon: 1, clampToTerrain: 'yes' } }, /clampToTerrain must be true or false/],
    [{ ...base, ground: 'floor' }, /ground must be "auto" or "lowest"/],
    [{ ...base, flyToZoom: 30 }, /flyToZoom must be a number from 0 to 24/],
    [{ ...base, unlit: 1 }, /unlit must be true or false/],
    [{ ...base, name: 5 }, /name must be text/],
    [{ ...base, attribution: 'IU3D' }, /attribution must be an object/],
    [{ ...base, attribution: { author: 7 } }, /attribution\.author must be text/],
    ['hq', /must be an object/]
];

test('valid entries pass', () => {
    for (const entry of valid) assert.deepEqual(checkEntry(entry).errors, [], JSON.stringify(entry));
});

test('invalid entries fail with a clear message', () => {
    for (const [entry, message] of invalid) {
        const { errors } = checkEntry(entry);
        assert.ok(errors.some((e) => message.test(e)), `${JSON.stringify(entry)} → ${JSON.stringify(errors)}`);
    }
});

test('unknown fields are warnings, not errors', () => {
    const { errors, warnings } = checkEntry({ ...base, scael: 2, placement: { lat: 1, lon: 1, heading: 0, hdg: 3 } });
    assert.deepEqual(errors, []);
    assert.equal(warnings.length, 2);
    assert.match(warnings[0], /scael is not a known field/);
    assert.match(warnings[1], /placement\.hdg is not a known field/);
});

test('top level: defaults, limits and bad values', () => {
    const empty = checkManifest({});
    assert.equal(empty.fatal, undefined);
    assert.equal(empty.allowLocalFiles, true);
    assert.deepEqual(empty.limits, { maxModelBytes: DEFAULT_MAX_MODEL_BYTES, oversize: 'ask' });

    const set = checkManifest({ allowLocalFiles: false, maxModelBytes: 1000, oversize: 'refuse', models: [base] });
    assert.equal(set.allowLocalFiles, false);
    assert.deepEqual(set.limits, { maxModelBytes: 1000, oversize: 'refuse' });
    assert.equal(set.entries.length, 1);

    const bad = checkManifest({ maxModelBytes: '50MB', oversize: 'maybe', extra: 1 });
    assert.deepEqual(bad.limits, { maxModelBytes: DEFAULT_MAX_MODEL_BYTES, oversize: 'ask' });
    assert.equal(bad.warnings.length, 3);

    assert.match(checkManifest({ models: {} }).fatal, /models must be a list/);
    assert.match(checkManifest('x').fatal, /must be an object/);
    assert.equal(checkManifest([base]).entries.length, 1); // older bare-list form
});

test('the example model pack passes', () => {
    const json = JSON.parse(readFileSync(new URL('../examples/model-pack/public/plugin-3d-models/models.json', import.meta.url), 'utf8'));
    const check = checkManifest(json);
    assert.equal(check.fatal, undefined);
    assert.deepEqual(check.warnings, []);
    for (const entry of check.entries) assert.deepEqual(checkEntry(entry), { errors: [], warnings: [] });
});
