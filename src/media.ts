// Only the single-file edition installs a catalog. Keep normal Vite URLs
// relative so the hosted build also works under a nested path.
export function asset(path: string): string {
  const host = globalThis as typeof globalThis & { __nocturneAssets?: Readonly<Record<string, string>> }
  return host.__nocturneAssets?.[path] ?? path
}
