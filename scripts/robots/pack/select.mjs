// A robot is published when every file in it has a license that allows it (see licenses/find.mjs).
export function publishable(robots) {
  const ok = (r) => Boolean(r.license?.spdx);
  return { kept: robots.filter(ok), dropped: robots.filter((r) => !ok(r)) };
}
