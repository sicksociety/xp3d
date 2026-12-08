let pending;
let latest;

export function getChallengeList(CTFd, { reuse = false, refresh = false } = {}) {
  if (pending && !refresh) return pending;
  if (reuse && latest) return Promise.resolve(latest);

  const request = CTFd.pages.challenges
    .getChallenges()
    .then(rows => {
      if (!Array.isArray(rows)) throw new Error("Invalid challenge list");
      if (pending === request) {
        latest = rows;
        window.dispatchEvent(new CustomEvent("xp3d:challenge-list", { detail: rows }));
      }
      return rows;
    })
    .catch(error => {
      if (pending === request) latest = undefined;
      throw error;
    })
    .finally(() => {
      if (pending === request) pending = undefined;
    });

  pending = request;
  return request;
}
