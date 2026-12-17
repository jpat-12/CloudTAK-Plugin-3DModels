// Checks a models.json against the rules in ../schema/models.schema.json and says what is wrong
// in words an admin can act on ("models[2] (hq): placement.lat must be a number from -90 to 90,
// got "39.1""). Hand-written on purpose: CloudTAK compiles this plugin with only its own
// dependencies, so there is no JSON Schema library to lean on. Keep the two in step: a rule
// added here goes into the schema file too, and tools/test-manifest.mjs exercises both.
//
// Pure module (no Vue, no DOM), so it can be tested with plain Node.

/** Default for "maxModelBytes": larger files are refused or need "Load anyway". */
export const DEFAULT_MAX_MODEL_BYTES = 50 * 1024 * 1024;

export type OversizePolicy = 'ask' | 'refuse';

export interface ManifestLimits {
    /** Largest model file, in bytes, that loads without asking. */
    maxModelBytes: number;
    /** Above the limit: "ask" offers Load anyway, "refuse" doesn't load the file at all. */
    oversize: OversizePolicy;
}

export interface EntryCheck {
    /** Problems that stop this model from loading. */
    errors: string[];
    /** Problems worth fixing that don't stop it (unknown fields, which are ignored). */
    warnings: string[];
}

export interface ManifestCheck {
    /** Set when the file as a whole is unusable; nothing in it loads. */
    fatal?: string;
    allowLocalFiles: boolean;
    limits: ManifestLimits;
    /** The raw model entries, in file order. Check each with checkEntry(). */
    entries: unknown[];
    /** Problems with the top-level fields. The models still load. */
    warnings: string[];
}

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

const TOP_KEYS = new Set(['$schema', 'allowLocalFiles', 'maxModelBytes', 'oversize', 'models']);
const ENTRY_KEYS = new Set(['id', 'name', 'description', 'url', 'placement', 'recenter', 'ground', 'unlit', 'flyToZoom', 'attribution']);
const PLACEMENT_KEYS = new Set(['lat', 'lon', 'heading', 'scale', 'altitude', 'clampToTerrain']);
const ATTRIBUTION_KEYS = new Set(['title', 'author', 'url', 'license', 'licenseUrl', 'changes']);

function show(v: unknown): string {
    if (typeof v === 'string') return JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}…` : v);
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'a list';
    if (typeof v === 'object') return 'an object';
    return String(v);
}

function isObject(v: unknown): v is Record<string, unknown> {
    return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
    return typeof v === 'number' && Number.isFinite(v);
}

function unknownKeys(obj: Record<string, unknown>, allowed: Set<string>, where: string, out: string[]): void {
    for (const key of Object.keys(obj)) {
        if (!allowed.has(key)) out.push(`${where}${key} is not a known field and is ignored (check the spelling)`);
    }
}

/** Check the top level of models.json. Accepts the old form too: a bare list of models. */
export function checkManifest(json: unknown): ManifestCheck {
    const result: ManifestCheck = {
        allowLocalFiles: true,
        limits: { maxModelBytes: DEFAULT_MAX_MODEL_BYTES, oversize: 'ask' },
        entries: [],
        warnings: []
    };

    if (Array.isArray(json)) {
        result.entries = json;
        return result;
    }
    if (!isObject(json)) {
        result.fatal = `models.json must be an object with a "models" list, got ${show(json)}`;
        return result;
    }

    unknownKeys(json, TOP_KEYS, '', result.warnings);

    if ('allowLocalFiles' in json) {
        if (typeof json.allowLocalFiles === 'boolean') result.allowLocalFiles = json.allowLocalFiles;
        else result.warnings.push(`allowLocalFiles must be true or false, got ${show(json.allowLocalFiles)}; using true`);
    }
    if ('maxModelBytes' in json) {
        const v = json.maxModelBytes;
        if (isFiniteNumber(v) && Number.isInteger(v) && v >= 1) result.limits.maxModelBytes = v;
        else result.warnings.push(`maxModelBytes must be a whole number of bytes, 1 or more, got ${show(v)}; using ${DEFAULT_MAX_MODEL_BYTES}`);
    }
    if ('oversize' in json) {
        const v = json.oversize;
        if (v === 'ask' || v === 'refuse') result.limits.oversize = v;
        else result.warnings.push(`oversize must be "ask" or "refuse", got ${show(v)}; using "ask"`);
    }
    if ('models' in json) {
        if (Array.isArray(json.models)) result.entries = json.models;
        else result.fatal = `models must be a list, got ${show(json.models)}`;
    }
    return result;
}

function optString(obj: Record<string, unknown>, key: string, where: string, errors: string[]): void {
    if (key in obj && typeof obj[key] !== 'string') errors.push(`${where}${key} must be text, got ${show(obj[key])}`);
}

function optBoolean(obj: Record<string, unknown>, key: string, where: string, errors: string[]): void {
    if (key in obj && typeof obj[key] !== 'boolean') errors.push(`${where}${key} must be true or false, got ${show(obj[key])}`);
}

function optNumber(obj: Record<string, unknown>, key: string, where: string, errors: string[],
    range: { min?: number; max?: number; exclusiveMin?: number } = {}): void {
    if (!(key in obj)) return;
    const v = obj[key];
    const { min, max, exclusiveMin } = range;
    const ok = isFiniteNumber(v)
        && (min === undefined || v >= min)
        && (max === undefined || v <= max)
        && (exclusiveMin === undefined || v > exclusiveMin);
    if (ok) return;
    let what = 'a number';
    if (min !== undefined && max !== undefined) what = `a number from ${min} to ${max}`;
    else if (exclusiveMin !== undefined) what = `a number above ${exclusiveMin}`;
    errors.push(`${where}${key} must be ${what}, got ${show(v)}`);
}

/** Label for messages: models[2] (hq-building). */
export function entryLabel(raw: unknown, index: number): string {
    const id = isObject(raw) && typeof raw.id === 'string' && raw.id.trim() ? ` (${raw.id.trim()})` : '';
    return `models[${index}]${id}`;
}

/** Check one entry of "models". */
export function checkEntry(raw: unknown): EntryCheck {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!isObject(raw)) {
        errors.push(`must be an object, got ${show(raw)}`);
        return { errors, warnings };
    }
    unknownKeys(raw, ENTRY_KEYS, '', warnings);

    const id = typeof raw.id === 'string' ? raw.id.trim() : raw.id;
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
        errors.push(`id is required: 1–64 letters, digits, "-" or "_", starting with a letter or digit; got ${show(raw.id ?? null)}`);
    } else if (id.startsWith('local-')) {
        errors.push('id must not start with "local-" (that prefix is kept for files opened from a device)');
    }

    if (typeof raw.url !== 'string' || !raw.url.trim()) {
        errors.push(`url is required: the .glb file, relative to models.json or a path on this server; got ${show(raw.url ?? null)}`);
    }
    optString(raw, 'name', '', errors);
    optString(raw, 'description', '', errors);

    if (!isObject(raw.placement)) {
        errors.push(`placement is required: an object with at least "lat" and "lon"; got ${show(raw.placement ?? null)}`);
    } else {
        const p = raw.placement;
        unknownKeys(p, PLACEMENT_KEYS, 'placement.', warnings);
        if (!('lat' in p)) errors.push('placement.lat is required');
        if (!('lon' in p)) errors.push('placement.lon is required');
        optNumber(p, 'lat', 'placement.', errors, { min: -90, max: 90 });
        optNumber(p, 'lon', 'placement.', errors, { min: -180, max: 180 });
        optNumber(p, 'heading', 'placement.', errors);
        optNumber(p, 'scale', 'placement.', errors, { exclusiveMin: 0 });
        optNumber(p, 'altitude', 'placement.', errors);
        optBoolean(p, 'clampToTerrain', 'placement.', errors);
    }

    optBoolean(raw, 'recenter', '', errors);
    if ('ground' in raw && raw.ground !== 'auto' && raw.ground !== 'lowest') {
        errors.push(`ground must be "auto" or "lowest", got ${show(raw.ground)}`);
    }
    optBoolean(raw, 'unlit', '', errors);
    optNumber(raw, 'flyToZoom', '', errors, { min: 0, max: 24 });

    if ('attribution' in raw) {
        if (!isObject(raw.attribution)) {
            errors.push(`attribution must be an object, got ${show(raw.attribution)}`);
        } else {
            const a = raw.attribution;
            unknownKeys(a, ATTRIBUTION_KEYS, 'attribution.', warnings);
            for (const key of ATTRIBUTION_KEYS) optString(a, key, 'attribution.', errors);
        }
    }

    return { errors, warnings };
}

/** "52.4 MB" for messages. */
export function formatBytes(bytes: number): string {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
