import { createSignal } from 'solid-js';
import { version } from '../../../packages/trisolid/package.json';

// State shared by the header and the pages. Each page load renders one
// tree, so module-level signals are enough here.

/** Whether the docs navigation drawer is open on small screens. */
export const [menuOpen, setMenuOpen] = createSignal(false);

/** Whether the search dialog is open. */
export const [searchOpen, setSearchOpen] = createSignal(false);

export const REPOSITORY_URL = 'https://github.com/lxsmnsyc/trisolid';
export const NPM_URL = 'https://www.npmjs.com/package/trisolid';

/** The version of trisolid, like "0.1.0-stage.0". */
export const VERSION = version;
