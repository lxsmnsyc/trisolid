/**
 * Throws the error every stub throws until its node lands. Stubs call it when they are
 * called or rendered, never when their module is imported.
 */
// oxlint-disable-next-line import/prefer-default-export
export function throwNotImplemented(name: string): never {
  throw new Error(`trisolid: not implemented: ${name}`);
}
