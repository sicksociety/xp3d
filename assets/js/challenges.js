import Alpine from "alpinejs";

import CTFd from "./index";

import { Tab, Tooltip } from "bootstrap";
import highlight from "./theme/highlight";
import { formatUtcTimestamp } from "./theme/times";
import { getChallengeList } from "./workstation/challenge-list";
import { observeContainers } from "./workstation/container-feedback";
import { setupTitlebarDrag } from "./workstation/shell";

function announce(event, detail) {
  window.dispatchEvent(new CustomEvent(`xp3d:${event}`, { detail }));
}

function showFlagFeedback(response, challenge, labels, flagInput) {
  const { status, message } = response;
  if (status === "correct") {
    const points = response.points ?? challenge.value;
    const award =
      points == null ? "" : labels.points.replace("[points]", () => String(points));
    const first = response.first_blood === true;
    const title = [labels.accepted, award].filter(Boolean).join(" — ");
    announce("dialog", {
      kind: first ? "first-blood" : "success",
      title,
      banner: first ? labels.firstBlood : "",
      message: message || "",
    });
    announce("balloon", {
      title: labels.solved.replace("[name]", () => challenge.name),
      message: award,
    });
  } else if (status === "incorrect") {
    announce("dialog", {
      kind: "error",
      title: labels.verificationError,
      message: message || labels.incorrect,
      returnFocus: flagInput,
    });
  } else if (["already_solved", "paused", "ratelimited"].includes(status)) {
    const fallback =
      status === "already_solved" ? labels.alreadySolved : labels[status];
    announce("dialog", { kind: "warning", message: message || fallback });
  }
}

function parseView(html) {
  const fragment = document.createElement("template");
  fragment.innerHTML = html;
  fragment.content.querySelectorAll('a[href*="://"]').forEach(link => {
    link.setAttribute("target", "_blank");
  });
  return fragment;
}

function addTargetBlank(html) {
  return parseView(html).innerHTML;
}

function prepareChallengeView(html) {
  const fragment = parseView(html);
  const dismissSelector = '[data-bs-dismiss="modal"], [data-dismiss="modal"]';
  for (const control of fragment.content.querySelectorAll(dismissSelector)) {
    const target =
      control.getAttribute("data-bs-target") ??
      control.getAttribute("data-target") ??
      control.getAttribute("href");
    if (
      target === "#challenge-window" ||
      ((!target || target === "#") && !control.closest(".modal"))
    ) {
      control.removeAttribute("data-bs-dismiss");
      control.removeAttribute("data-dismiss");
      control.setAttribute("data-case-dismiss", "");
    }
  }
  return fragment.innerHTML;
}

function afterDomUpdate() {
  return new Promise(resolve => Alpine.nextTick(resolve));
}

function hashCaseId() {
  const match = window.location.hash.match(/^#.+-(\d+)$/);
  return match ? Number(match[1]) : null;
}

function updateCaseHash(hash) {
  const url = new URL(window.location.href);
  url.hash = hash;
  history.replaceState(history.state, "", url);
}

function sortByTheme(items, setting) {
  try {
    const comparator = CTFd.config.themeSettings?.[setting];
    if (comparator) {
      items.sort(new Function(`return (${comparator})`)());
    }
  } catch (error) {
    console.error(`Error running ${setting}`, error);
  }
  return items;
}

// Older type scripts use this entry point for the same flag-attempt API.
CTFd.api ??= {};
CTFd.api.post_challenge_attempt ??= (params, body) =>
  CTFd.pages.challenge.submitChallenge(
    body.challenge_id,
    body.submission,
    params?.preview,
  );

window.Alpine = Alpine;

Alpine.store("challenge", {
  data: {},
  view: "",
});

Alpine.data("Hint", () => ({
  id: null,
  html: null,

  async showHint(event) {
    if (event.target.open) {
      let response = await CTFd.pages.challenge.loadHint(this.id);

      // Hint has some kind of prerequisite or access prevention
      if (response.errors) {
        event.target.open = false;
        CTFd._functions.challenge.displayUnlockError(response);
        return;
      }
      let hint = response.data;
      if (hint.content) {
        this.html = addTargetBlank(hint.html);
      } else {
        let answer = await CTFd.pages.challenge.displayUnlock(this.id);
        if (answer) {
          let unlock = await CTFd.pages.challenge.loadUnlock(this.id);

          if (unlock.success) {
            let response = await CTFd.pages.challenge.loadHint(this.id);
            let hint = response.data;
            this.html = addTargetBlank(hint.html);
          } else {
            event.target.open = false;
            CTFd._functions.challenge.displayUnlockError(unlock);
          }
        } else {
          event.target.open = false;
        }
      }
    }
  },
}));

Alpine.data("Challenge", () => ({
  id: null,
  next_id: null,
  submission: "",
  tab: null,
  solves: [],
  submissions: [],
  solution: null,
  response: null,
  share_url: null,
  max_attempts: 0,
  attempts: 0,
  ratingValue: 0,
  selectedRating: 0,
  ratingReview: "",
  ratingSubmitted: false,
  submitting: false,

  getStyles() {
    let styles = {
      "modal-dialog": true,
    };
    try {
      let size = CTFd.config.themeSettings.challenge_window_size;
      switch (size) {
        case "sm":
          styles["modal-sm"] = true;
          break;
        case "lg":
          styles["modal-lg"] = true;
          break;
        case "xl":
          styles["modal-xl"] = true;
          break;
        default:
          break;
      }
    } catch (error) {
      // Ignore errors with challenge window size
      console.log("Error processing challenge_window_size");
      console.log(error);
    }
    return styles;
  },

  async init() {
    highlight();
  },

  async showChallenge() {
    new Tab(this.$el).show();
  },

  async showSolves() {
    this.solves = await CTFd.pages.challenge.loadSolves(this.id);
    this.solves.forEach(solve => {
      solve.date = formatUtcTimestamp(solve.date);
      return solve;
    });
    new Tab(this.$el).show();
  },

  async showSubmissions() {
    let response = await CTFd.pages.users.userSubmissions("me", this.id);
    this.submissions = response.data;
    this.submissions.forEach(s => {
      s.date = formatUtcTimestamp(s.date);
      return s;
    });
    new Tab(this.$el).show();
  },

  getSolutionId() {
    let data = Alpine.store("challenge").data;
    return data.solution_id;
  },

  getSolutionState() {
    let data = Alpine.store("challenge").data;
    return data.solution_state;
  },

  async showSolution() {
    let solution_id = this.getSolutionId();
    CTFd._functions.challenge.displaySolution = solution => {
      this.solution = solution.html;
      new Tab(this.$el).show();
    };
    await CTFd.pages.challenge.displaySolution(solution_id);
  },

  getNextId() {
    let data = Alpine.store("challenge").data;
    return data.next_id;
  },

  nextChallenge() {
    this.$dispatch("load-challenge", this.getNextId());
  },

  async getShareUrl() {
    let body = {
      type: "solve",
      challenge_id: this.id,
    };
    const response = await CTFd.fetch("/api/v1/shares", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const data = await response.json();
    const url = data["data"]["url"];
    this.share_url = url;
  },

  copyShareUrl() {
    navigator.clipboard.writeText(this.share_url);
    let t = Tooltip.getOrCreateInstance(this.$el);
    t.enable();
    t.show();
    setTimeout(() => {
      t.hide();
      t.disable();
    }, 2000);
  },

  async submitChallenge() {
    const internal = CTFd._internal.challenge;
    const data = Alpine.store("challenge").data;
    if (this.submitting || Number(data.id) !== Number(this.id)) {
      return;
    }

    this.submitting = true;
    try {
      const hooks = CTFd._functions.challenge;
      let response;
      if (hooks.submitChallenge) {
        response = await hooks.submitChallenge(this.id, this.submission);
      } else if (typeof internal?.submit === "function") {
        response = await internal.submit(CTFd.config.preview);
      } else {
        response = await CTFd.pages.challenge.submitChallenge(this.id, this.submission);
      }
      if (typeof response?.json === "function") {
        response = await response.json();
      }

      if (response?.data?.status === "authentication_required") {
        const next = encodeURIComponent(
          window.location.pathname + window.location.hash,
        );
        window.location.assign(`${CTFd.config.urlRoot}/login?next=${next}`);
        return;
      }

      if (!response?.data) {
        return;
      }
      if (Alpine.store("challenge").data !== data) {
        window.dispatchEvent(new CustomEvent("load-challenges"));
        return;
      }

      this.response = response;
      const labels = this.$el?.closest(".xp-explorer")?.dataset;
      if (labels) {
        const input = this.$el
          .closest("#challenge-window")
          ?.querySelector("#challenge-input");
        showFlagFeedback(response.data, data, labels, input);
      }
      await this.renderSubmissionResponse(data);
    } finally {
      this.submitting = false;
    }
  },

  async renderSubmissionResponse(challengeData = Alpine.store("challenge").data) {
    if (this.response.data.status === "correct") {
      this.submission = "";
    }

    // Decide whether to check for the solution
    if (this.getSolutionId() == null) {
      if (
        await CTFd.pages.challenge.checkSolution(
          this.getSolutionState(),
          challengeData,
          this.response.data.status,
        )
      ) {
        let data = await CTFd.pages.challenge.getSolution(this.id);
        challengeData.solution_id = data?.id ?? null;
      }
    }

    // Increment attempts counter
    if (
      this.max_attempts > 0 &&
      this.response.data.status != "already_solved" &&
      this.response.data.status != "ratelimited"
    ) {
      this.attempts += 1;
    }

    // Dispatch load-challenges event to call loadChallenges in the ChallengeBoard
    window.dispatchEvent(new CustomEvent("load-challenges"));
  },

  async submitRating() {
    const response = await CTFd.pages.challenge.submitRating(
      this.id,
      this.selectedRating,
      this.ratingReview,
    );
    if (response.value) {
      this.ratingValue = this.selectedRating;
      this.ratingSubmitted = true;
    } else {
      alert("Error submitting rating");
    }
  },
}));

Alpine.data("ChallengeBoard", () => {
  let stopObserving;
  let titlebarDrag;
  let containerChallenge;
  let returnFocus;
  let labels;
  let routeWindow;
  let listRequest = 0;
  let caseRequest = 0;
  // Type scripts share CTFd._internal.challenge and must load one at a time.
  let pendingCase = Promise.resolve();

  return {
    loaded: false,
    listError: false,
    challenges: [],
    query: "",
    category: new URLSearchParams(window.location.search).get("category"),
    unsolvedOnly: false,
    selectedId: null,
    caseLoading: false,
    caseError: false,

    minimized: false,
    instanceOperation: null,

    init() {
      labels = this.$el.dataset;
      routeWindow = this.$el.closest("[data-xp-window]");
      const stage = this.$el.closest("[data-xp-stage]");
      titlebarDrag = setupTitlebarDrag(
        stage,
        this.$refs.panel,
        this.$refs.panelTitlebar,
        this.$refs.panelLayer,
      );
      this.loadChallenges(false);
      this.openHash();
    },

    watchContainer(data) {
      containerChallenge = { id: Number(data.id), name: data.name };
      stopObserving = observeContainers(
        CTFd.config.urlRoot,
        () => containerChallenge,
        kind => {
          this.instanceOperation = kind;
        },
        (kind, name, address) =>
          announce("balloon", {
            title: kind === "start" ? labels.instanceReady : labels.instanceStopped,
            message: kind === "start" && address ? `${name} — ${address}` : name,
          }),
      );
    },

    destroy() {
      caseRequest += 1;
      listRequest += 1;
      containerChallenge = undefined;
      stopObserving?.();
      stopObserving = undefined;
      titlebarDrag?.disconnect();
    },

    async loadChallenges(refresh = true) {
      const request = ++listRequest;
      this.listError = false;
      try {
        const rows = await getChallengeList(CTFd, { refresh });
        if (request === listRequest) {
          const groups = new Map();
          for (const row of rows) {
            const category = row.category ?? "";
            if (!groups.has(category)) {
              groups.set(category, []);
            }
            groups.get(category).push({ ...row, category });
          }
          this.challenges = sortByTheme(
            [...groups.keys()],
            "challenge_category_order",
          ).flatMap(category => sortByTheme(groups.get(category), "challenge_order"));
          if (!groups.has(this.category)) {
            this.category = null;
          }
        }
      } catch (error) {
        if (request === listRequest) {
          this.listError = true;
        }
      } finally {
        if (request === listRequest) {
          this.loaded = true;
        }
      }
    },

    caseId(id) {
      return `CASE-${String(id).padStart(3, "0")}`;
    },

    rowClasses(challenge) {
      const classes = challenge.solved_by_me ? ["xp-file-solved"] : [];
      for (const tag of challenge.tags ?? []) {
        if (tag.value) {
          classes.push(`tag-${tag.value.replace(/\s+/g, "-")}`);
        }
      }
      return classes;
    },

    get matchingChallenges() {
      const query = this.query.trim().toLowerCase();
      return this.challenges.filter(challenge => {
        if (this.unsolvedOnly && challenge.solved_by_me) {
          return false;
        }
        return (
          !query ||
          [
            challenge.name,
            challenge.category,
            this.caseId(challenge.id),
            ...(challenge.tags ?? []).map(tag => tag.value),
          ].some(value =>
            String(value ?? "")
              .toLowerCase()
              .includes(query),
          )
        );
      });
    },

    get categoryCounts() {
      const counts = new Map();
      for (const challenge of this.challenges) {
        if (challenge.type === "hidden") continue;
        const name = challenge.category;
        if (!counts.has(name)) counts.set(name, { name, solved: 0, total: 0 });
        const count = counts.get(name);
        count.total += 1;
        if (challenge.solved_by_me) count.solved += 1;
      }
      return [...counts.values()];
    },

    get allCounts() {
      const rows = this.challenges.filter(challenge => challenge.type !== "hidden");
      return `${rows.filter(challenge => challenge.solved_by_me).length}/${rows.length}`;
    },

    get dialogTitle() {
      const data = Alpine.store("challenge").data;
      if (!data.name) return labels.dialogDefault;
      const values = {
        category: data.category || labels.dialogUncategorized,
        name: data.name,
        points: data.value ?? "—",
      };
      return labels.dialogFormat.replace(
        /\[(category|name|points)\]/g,
        (_, token) => values[token],
      );
    },

    get visibleChallenges() {
      return this.matchingChallenges.filter(
        challenge => this.category === null || challenge.category === this.category,
      );
    },

    openHash() {
      const id = hashCaseId();
      if (id !== null) {
        return this.loadChallenge(id);
      }
      if (this.selectedId !== null) {
        this.closeChallenge();
      }
    },

    toggleChallengeWindow(fromTask = false) {
      if (fromTask && routeWindow.inert) {
        announce("restore-route");
        this.minimized = false;
      } else {
        this.minimized = !this.minimized;
      }
      Alpine.nextTick(() => {
        const target = this.minimized
          ? document.getElementById("xp-challenge-task")
          : this.$refs.panelTitle;
        target?.focus({ preventScroll: true });
      });
    },

    handleDialogKey(event) {
      if (event.defaultPrevented || event.target.closest(".modal.show")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        this.closeChallenge();
      }
    },

    restoreFocus() {
      const target =
        returnFocus?.isConnected && !returnFocus.disabled
          ? returnFocus
          : this.$refs.search;
      returnFocus = null;
      target?.focus();
    },

    clearSelection() {
      caseRequest += 1;
      this.selectedId = null;
      this.minimized = false;
      this.instanceOperation = null;
      containerChallenge = undefined;
      stopObserving?.();
      stopObserving = undefined;
      this.caseLoading = false;
      this.caseError = false;
      Alpine.store("challenge").data = {};
      Alpine.store("challenge").view = "";
      if (hashCaseId() !== null) {
        updateCaseHash("");
      }
    },

    closeChallenge() {
      this.clearSelection();
      Alpine.nextTick(() => this.restoreFocus());
    },

    handleLegacyDismiss(event) {
      if (event.target.closest("[data-case-dismiss]")) {
        event.preventDefault();
        this.closeChallenge();
      }
    },

    loadChallenge(id, trigger) {
      const challengeId = Number(id);
      if (
        !Number.isSafeInteger(challengeId) ||
        challengeId <= 0 ||
        (this.selectedId === challengeId && !this.caseError)
      ) {
        return pendingCase;
      }

      const request = ++caseRequest;
      returnFocus = trigger ?? returnFocus;
      this.selectedId = challengeId;
      this.minimized = false;
      this.instanceOperation = null;
      containerChallenge = undefined;
      stopObserving?.();
      stopObserving = undefined;
      this.caseLoading = true;
      this.caseError = false;
      const store = Alpine.store("challenge");
      store.data = {};
      store.view = "";
      this.$refs.panelBody.scrollTop = 0;
      Alpine.nextTick(() => this.$refs.panelTitle.focus({ preventScroll: true }));

      pendingCase = pendingCase.then(async () => {
        if (request !== caseRequest) return;

        try {
          const data = await CTFd.pages.challenges.getChallenge(challengeId);
          if (request !== caseRequest) return;
          if (!data?.type_data?.scripts?.view) {
            throw new Error("Challenge view is unavailable");
          }

          if (
            ["container", "containers"].includes(data.type) ||
            /\/plugins\/containers\//.test(data.type_data.scripts.view)
          ) {
            this.watchContainer(data);
          }
          const hooks = CTFd._functions.challenge;
          CTFd._internal.challenge = {};
          await hooks.displayChallenge?.(data);
          if (request !== caseRequest) return;
          await CTFd.utils.ajax.getScript(
            CTFd.config.urlRoot + data.type_data.scripts.view,
          );
          if (request !== caseRequest) return;

          const internal = CTFd._internal.challenge;
          internal.data = data;
          await internal.preRender?.();
          if (request !== caseRequest) return;

          // Legacy type renderers accept Markdown. The full server view retains plugin controls.
          const legacyView = await internal.render?.(internal.data.description ?? "");
          if (request !== caseRequest) return;
          store.data = internal.data;
          if (hooks.renderChallenge) {
            await afterDomUpdate();
            if (request !== caseRequest) return;
            await hooks.renderChallenge(internal);
          } else {
            store.view = prepareChallengeView(internal.data.view || legacyView || "");
          }

          await afterDomUpdate();
          if (request !== caseRequest) return;
          await internal.postRender?.();
          if (request === caseRequest) {
            updateCaseHash(`#${encodeURIComponent(data.name)}-${challengeId}`);
          }
        } catch (error) {
          if (request === caseRequest) {
            this.caseError = true;
            this.instanceOperation = null;
            containerChallenge = undefined;
            stopObserving?.();
            stopObserving = undefined;
            store.data = {};
            store.view = "";
            console.error("Could not load challenge", error);
          }
        } finally {
          if (request === caseRequest) {
            this.caseLoading = false;
          }
        }
      });
      return pendingCase;
    },
  };
});

Alpine.start();
