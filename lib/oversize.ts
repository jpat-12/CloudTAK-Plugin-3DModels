// The file-size guard. A very large GLB is downloaded, then parsed on the main thread by
// three.js, which can freeze the browser (and run a tablet out of memory) for a long time. So a
// file above the limit in models.json ("maxModelBytes", default 50 MiB) is stopped before it is
// parsed. With "oversize": "ask" (the default) the user can choose Load anyway for this session;
// with "refuse" they can't.

import { formatBytes } from './manifest-schema.ts';

export class OversizeError extends Error {
    /** The file's size, or with partial, how much had arrived when the download was stopped. */
    readonly bytes: number;
    readonly limit: number;

    constructor(bytes: number, limit: number, partial: boolean) {
        super(`${partial ? 'More than ' : ''}${formatBytes(bytes)}: this model is above the ${formatBytes(limit)} limit set for this CloudTAK, so it was not loaded. Large models can freeze the browser.`);
        this.name = 'OversizeError';
        this.bytes = bytes;
        this.limit = limit;
    }
}

/** Models the user chose "Load anyway" for, this session only. */
export const allowedOversize = new Set<string>();
