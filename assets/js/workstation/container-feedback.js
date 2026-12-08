// Observe the Containers plugin's player requests without changing their payloads,
// response streams, or timing. The plugin still owns all operations and polling.
export function observeContainers(urlRoot, activeChallenge, onProgress, onComplete) {
  const originalFetch = window.fetch;
  const { open, send } = XMLHttpRequest.prototype;
  const requests = new WeakMap();
  let operation;

  function track(method, url, body) {
    const challenge = activeChallenge();
    if (!challenge || !url) return;
    const target = new URL(url, location.href);
    if (target.origin !== location.origin) return;
    const path = target.pathname.startsWith(`${urlRoot}/`)
      ? target.pathname.slice(urlRoot.length)
      : target.pathname;
    const endpoint = path.match(
      /^\/(?:containers\/api|api\/v1\/containers)\/(request|reset|stop|info)(?:\/(\d+))?$/,
    );
    if (!endpoint) return;
    const [, action, infoId] = endpoint;
    if (action === "info") {
      if (
        method === "GET" &&
        +infoId === challenge.id &&
        operation?.kind === "start" &&
        operation.challenge === challenge
      )
        return operation;
      return;
    }
    if (method !== "POST") return;
    if (typeof body === "string") {
      let id;
      try {
        const params = JSON.parse(body);
        id = params.challenge_id ?? params.chal_id;
      } catch {
        return;
      }
      if (Number(id) !== challenge.id) return;
    }
    operation = { challenge, kind: action === "stop" ? "stop" : "start" };
    onProgress(operation.kind);
    return operation;
  }

  function finish(request, data) {
    if (request !== operation || activeChallenge() !== operation.challenge) return;
    const { challenge, kind } = operation;
    const status = data?.instance_status ?? data?.status;
    const connection = data?.connection ?? data;
    const host = connection?.host ?? connection?.hostname;
    const port = connection?.port;
    const endpoint = host && port ? `${host}:${port}` : host;
    const pending = ["pending", "provisioning", "starting"].includes(status);
    if (
      pending ||
      (kind === "start" &&
        ["created", "existing"].includes(status) &&
        data?.instance_uuid &&
        !endpoint &&
        !connection?.urls?.length)
    )
      return;

    operation = undefined;
    onProgress(null);
    if (data?.error) return;
    if (
      kind === "stop"
        ? data?.success
        : endpoint || connection?.urls?.length || status === "running"
    ) {
      onComplete(kind, challenge.name, endpoint);
    }
  }

  function watchedFetch(input, options) {
    const method = (options?.method ?? input?.method ?? "GET").toUpperCase();
    const request = track(method, input?.url ?? String(input), options?.body);
    const response = originalFetch.apply(this, arguments);
    if (request) {
      response
        .then(result => (result.ok ? result.clone().json() : null))
        .then(
          data => finish(request, data),
          () => finish(request, null),
        );
    }
    return response;
  }

  function watchedOpen(method, url) {
    requests.set(this, { method: String(method).toUpperCase(), url });
    return open.apply(this, arguments);
  }

  function watchedSend(body) {
    const target = requests.get(this);
    const request = target && track(target.method, target.url, body);
    if (request) {
      this.addEventListener(
        "loadend",
        () => {
          let data;
          try {
            if (this.status >= 200 && this.status < 300) {
              data =
                this.responseType === "json"
                  ? this.response
                  : JSON.parse(this.responseText);
            }
          } catch {
            // Leave the plugin's own response handling in place.
          }
          finish(request, data);
        },
        { once: true },
      );
    }
    return send.apply(this, arguments);
  }

  window.fetch = watchedFetch;
  XMLHttpRequest.prototype.open = watchedOpen;
  XMLHttpRequest.prototype.send = watchedSend;
  return () => {
    operation = undefined;
    if (window.fetch === watchedFetch) window.fetch = originalFetch;
    if (XMLHttpRequest.prototype.open === watchedOpen)
      XMLHttpRequest.prototype.open = open;
    if (XMLHttpRequest.prototype.send === watchedSend)
      XMLHttpRequest.prototype.send = send;
  };
}
