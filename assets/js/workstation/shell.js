import { Modal } from "bootstrap";
import { setupWorkstationAudio } from "../audio/workstation";
import { formatUtcTimestamp, parseCtfTimestamp } from "../theme/times";
import { getChallengeList } from "./challenge-list";
import { setupWorkstationView } from "./view";
import { setupWorkstationBoot } from "./boot";

const preferences = {
  remove(key) {
    try {
      localStorage.removeItem(`xp3d:${key}`);
    } catch {
      // The current page can still use the preference.
    }
  },
  get(key) {
    try {
      return localStorage.getItem(`xp3d:${key}`);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`xp3d:${key}`, value);
    } catch {
      // The current page can still use the preference.
    }
  },
};

function setupStartMenu(stage, CTFd) {
  const start = stage.querySelector("[data-xp-start]");
  const summary = start.querySelector("summary");
  const categories = start.querySelector("[data-xp-categories]");
  const allChallenges = categories.querySelector(".xp-all-challenges");
  const status = categories.querySelector("[data-xp-category-status]");
  const list = categories.querySelector("[data-xp-category-list]");
  const challengeUrl = new URL(allChallenges.href);
  const { admin, authed, visibility, uncategorized } = categories.dataset;
  const onChallenges = location.pathname === challengeUrl.pathname;
  const mayFetch =
    admin === "true" ||
    visibility === "public" ||
    (visibility === "private" && authed === "true");
  let openRequest = 0;

  function selectCategory(event, category) {
    if (
      !onChallenges ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    const url = new URL(location.href);
    if (category === null) url.searchParams.delete("category");
    else url.searchParams.set("category", category);
    history.replaceState(history.state, "", url);
    window.dispatchEvent(new CustomEvent("xp3d:category", { detail: category }));
    start.open = false;
    const main = stage.querySelector("main");
    main.focus({ preventScroll: true });
  }

  function renderCategories(rows) {
    const counts = new Map();
    for (const row of rows) {
      if (row.type === "hidden") continue;
      const name = row.category ?? "";
      const count = counts.get(name) ?? { solved: 0, total: 0 };
      count.total += 1;
      if (row.solved_by_me) count.solved += 1;
      counts.set(name, count);
    }

    const links = document.createDocumentFragment();
    for (const [name, count] of counts) {
      const url = new URL(challengeUrl);
      url.searchParams.set("category", name);
      const item = document.createElement("li");
      const link = document.createElement("a");
      const label = document.createElement("span");
      const ratio = document.createElement("span");
      link.href = url;
      label.textContent = name || uncategorized;
      ratio.textContent = `${count.solved}/${count.total}`;
      ratio.className = "xp-category-count";
      link.append(allChallenges.querySelector("svg").cloneNode(true), label, ratio);
      link.addEventListener("click", event => selectCategory(event, name));
      item.append(link);
      links.append(item);
    }

    const selected = new URLSearchParams(location.search).get("category");
    const selectedUrl = new URL(challengeUrl);
    if (selected !== null) selectedUrl.searchParams.set("category", selected);
    if (onChallenges) {
      allChallenges.removeAttribute("aria-current");
      const active =
        selected === null
          ? allChallenges
          : [...links.querySelectorAll("a")].find(
              link => link.href === selectedUrl.href,
            );
      active?.setAttribute("aria-current", "true");
    }

    // Preserve focus across solve-count refreshes.
    const focused = list.contains(document.activeElement)
      ? document.activeElement.href
      : null;
    list.replaceChildren(links);
    if (focused)
      [...list.querySelectorAll("a")].find(link => link.href === focused)?.focus();
    status.textContent = counts.size ? "" : status.dataset.empty;
    status.hidden = counts.size > 0;
  }

  allChallenges.addEventListener("click", event => selectCategory(event, null));
  start.addEventListener("toggle", async () => {
    const request = ++openRequest;
    if (!start.open || !mayFetch) return;
    if (!list.childElementCount) {
      status.textContent = status.dataset.loading;
      status.hidden = false;
    }

    try {
      const rows = await getChallengeList(CTFd, { reuse: onChallenges });
      if (start.open && request === openRequest) renderCategories(rows);
    } catch {
      if (start.open && request === openRequest) {
        list.replaceChildren();
        status.textContent = status.dataset.error;
        status.hidden = false;
      }
    }
  });
  window.addEventListener("xp3d:challenge-list", event => {
    if (start.open && mayFetch && onChallenges) renderCategories(event.detail);
  });

  document.addEventListener("pointerdown", event => {
    if (start.open && !start.contains(event.target)) start.open = false;
  });
  start.addEventListener("keydown", event => {
    if (event.key === "Escape" && start.open) {
      event.stopPropagation();
      start.open = false;
      summary.focus();
    }
  });
}

export function setupTitlebarDrag(stage, windowFrame, titlebar, bounds) {
  const desktop = stage.querySelector("[data-xp-desktop]");
  let drag;
  let position = [0, 0];
  function reset() {
    drag = undefined;
    position = [0, 0];
    windowFrame.style.removeProperty("--xp-window-x");
    windowFrame.style.removeProperty("--xp-window-y");
  }

  function move(x, y, left, top) {
    const clamp = (number, low, high) => Math.max(low, Math.min(number, high));
    position = [
      clamp(x, 4 - left, bounds.clientWidth - windowFrame.offsetWidth - left - 4),
      clamp(y, 4 - top, bounds.clientHeight - windowFrame.offsetHeight - top - 4),
    ];
    windowFrame.style.setProperty("--xp-window-x", `${position[0]}px`);
    windowFrame.style.setProperty("--xp-window-y", `${position[1]}px`);
  }

  function localPoint(event) {
    const { left, top } = stage.getBoundingClientRect();
    const matrix = new DOMMatrix(
      getComputedStyle(desktop).transform === "none"
        ? undefined
        : getComputedStyle(desktop).transform,
    );
    const point = new DOMPoint(
      event.clientX - left,
      event.clientY - top,
    ).matrixTransform(matrix.inverse());
    return [point.x / point.w, point.y / point.w];
  }

  titlebar.addEventListener("pointerdown", event => {
    if (
      event.button !== 0 ||
      event.pointerType !== "mouse" ||
      event.target.closest("button, a")
    )
      return;
    if (!matchMedia("(min-width: 950px)").matches || windowFrame.inert) return;
    const [x, y] = localPoint(event);
    drag = {
      id: event.pointerId,
      x,
      y,
      offsetX: position[0],
      offsetY: position[1],
      left: windowFrame.offsetLeft - position[0],
      top: windowFrame.offsetTop - position[1],
    };
    titlebar.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  titlebar.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const [x, y] = localPoint(event);
    move(drag.offsetX + x - drag.x, drag.offsetY + y - drag.y, drag.left, drag.top);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    titlebar.addEventListener(event, () => {
      drag = undefined;
    });
  }

  const resize = new ResizeObserver(entries => {
    if (!bounds.clientWidth || !windowFrame.offsetHeight || !position.some(Boolean))
      return;
    if (entries.some(({ target }) => target === stage)) {
      reset();
    } else {
      // Submissions and late-loading content can grow a dragged window.
      const [x, y] = position;
      move(x, y, windowFrame.offsetLeft - x, windowFrame.offsetTop - y);
    }
  });
  resize.observe(stage);
  resize.observe(windowFrame);
  return { reset, disconnect: () => resize.disconnect() };
}

function setupWindowMenu(stage) {
  const bar = stage.querySelector(".xp-menubar");
  if (!bar) return;
  const menus = [...bar.querySelectorAll("details")];
  for (const menu of menus) {
    menu.addEventListener("toggle", () => {
      if (menu.open)
        menus.forEach(other => {
          if (other !== menu) other.open = false;
        });
    });
  }
  document.addEventListener("pointerdown", event => {
    if (!bar.contains(event.target))
      menus.forEach(menu => {
        menu.open = false;
      });
  });
  bar.addEventListener("keydown", event => {
    const menu = event.target.closest("details");
    if (event.key === "Escape" && menu?.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  const address = stage.querySelector("[data-xp-address]");
  const actions = {
    address: () => {
      address.focus();
      address.select();
    },
    minimize: () => stage.querySelector("[data-xp-minimize]").click(),
    view: () => stage.querySelector(".xp-tray [data-xp-view]").click(),
    scan: () => stage.querySelector("[data-xp-scan]").click(),
  };
  bar.addEventListener("click", event => {
    const button = event.target.closest("[data-xp-menu-action]");
    if (!button) return;
    const menu = button.closest("details");
    menu.open = false;
    menu.querySelector("summary").focus();
    actions[button.dataset.xpMenuAction]();
  });
}

function setupRouteWindow(stage, reducedMotion) {
  const desktop = stage.querySelector("[data-xp-desktop]");
  const workspace = stage.querySelector("[data-xp-workspace]");
  const windowFrame = stage.querySelector("[data-xp-window]");
  const task = stage.querySelector("[data-xp-window-task]");
  const minimize = stage.querySelector("[data-xp-minimize]");
  const titlebar = stage.querySelector("[data-xp-titlebar]");
  let focusBeforeMinimize;
  let animation;

  function toggle(restoreOnly = false) {
    const visible = task.getAttribute("aria-pressed") === "true";
    if (visible && restoreOnly) return;

    animation?.cancel();
    if (visible) {
      focusBeforeMinimize = windowFrame.contains(document.activeElement)
        ? document.activeElement
        : null;
    }
    task.setAttribute("aria-pressed", String(!visible));
    windowFrame.inert = visible;

    if (visible) {
      task.focus({ preventScroll: true });
    } else {
      windowFrame.hidden = false;
      (focusBeforeMinimize || titlebar).focus({ preventScroll: true });
      // ECharts and other existing pages measure their host on resize.
      window.dispatchEvent(new Event("resize"));
    }

    if (reducedMotion.matches || !windowFrame.animate) {
      windowFrame.hidden = visible;
      return;
    }

    const keyframes = [
      { opacity: 0, scale: 0.96 },
      { opacity: 1, scale: 1 },
    ];
    animation = windowFrame.animate(visible ? keyframes.reverse() : keyframes, {
      duration: 140,
      easing: "ease-out",
      fill: "both",
    });
    const current = animation;
    current.onfinish = () => {
      windowFrame.hidden = visible;
      current.cancel();
    };
  }

  titlebar.tabIndex = -1;
  task.addEventListener("click", () => toggle());
  minimize.addEventListener("click", () => toggle());
  window.addEventListener("xp3d:category", () => toggle(true));
  window.addEventListener("xp3d:restore-route", () => toggle(true));
  const skip = document.querySelector('.cf-skip-link[href="#main-content"]');
  skip?.addEventListener("click", () => toggle(true));

  setupTitlebarDrag(stage, windowFrame, titlebar, workspace);

  // Bootstrap appends modal backdrops to body. Keep a backdrop for a modal
  // rendered in the desktop in the same stacking context as that modal.
  document.addEventListener("show.bs.modal", event => {
    if (!desktop.contains(event.target)) return;
    const existing = new Set(
      document.body.querySelectorAll(":scope > .modal-backdrop"),
    );
    queueMicrotask(() => {
      if (event.defaultPrevented) return;
      const backdrop = [
        ...document.body.querySelectorAll(":scope > .modal-backdrop"),
      ].find(element => !existing.has(element));
      if (backdrop) desktop.append(backdrop);
    });
  });
}

function setupTray(stage) {
  const clock = stage.querySelector("[data-xp-clock]");
  const overviewClock = stage.querySelector("[data-xp-overview-clock]");
  const systemPhase = stage.querySelector("[data-xp-system-phase]");
  const scanlines = stage.querySelector("[data-xp-scan]");
  const start = parseCtfTimestamp(window.init?.start);
  const end = parseCtfTimestamp(window.init?.end);

  function tick() {
    const timestamp = new Date();
    const iso = timestamp.toISOString();
    clock.textContent = `${iso.slice(11, 16)} UTC`;
    overviewClock.textContent = iso.slice(11, 19);
    overviewClock.dateTime = clock.dateTime = iso;
    const now = timestamp.getTime();
    const pending = start !== null && now < start;
    const ended = end !== null && now >= end;
    const phase = systemPhase.dataset[ended ? "ended" : pending ? "pending" : "live"];
    if (systemPhase.textContent !== phase) systemPhase.textContent = phase;
    let status = clock.dataset.open;
    if (ended) {
      status = clock.dataset.ended;
    } else if (pending || end !== null) {
      const minutes = Math.ceil(((pending ? start : end) - now) / 60000);
      const hours = Math.floor(minutes / 60);
      status = `${pending ? clock.dataset.start : clock.dataset.end} ${hours}h ${minutes % 60}m`;
    }
    clock.title = status;
  }

  tick();
  setInterval(() => {
    if (!document.hidden) tick();
  }, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });

  function setScanlines(enabled) {
    stage.classList.toggle("has-scanlines", enabled);
    scanlines.setAttribute("aria-pressed", String(enabled));
  }
  setScanlines(preferences.get("scanlines") === "on");
  scanlines.addEventListener("click", () => {
    const enabled = !stage.classList.contains("has-scanlines");
    setScanlines(enabled);
    preferences.set("scanlines", enabled ? "on" : "off");
  });
}
function setupSystemInfo(stage) {
  const start = stage.querySelector("[data-xp-start]");
  const trigger = start.querySelector("[data-xp-system-info]");
  const summary = start.querySelector("summary");
  const element = stage.querySelector("#xp-system-info");

  for (const [selector, value] of [
    ["[data-xp-event-start]", window.init?.start],
    ["[data-xp-event-end]", window.init?.end],
  ]) {
    const label = formatUtcTimestamp(value);
    if (!label) continue;
    const time = element.querySelector(selector);
    time.textContent = label;
    time.dateTime = new Date(parseCtfTimestamp(value)).toISOString();
    time.hidden = false;
    time.nextElementSibling.hidden = true;
  }

  trigger.addEventListener("click", () => {
    Modal.getOrCreateInstance(element).show(trigger);
  });
  element.addEventListener("shown.bs.modal", () => {
    start.open = false;
    element.querySelector("[data-xp-system-ok]").focus({ preventScroll: true });
  });
  element.addEventListener("hidden.bs.modal", () => {
    summary.focus({ preventScroll: true });
  });
}

function setupFeedback(stage, reducedMotion, play) {
  const layer = stage.querySelector("[data-xp-feedback-layer]");
  const dialog = stage.querySelector("[data-xp-feedback]");
  const balloon = stage.querySelector("[data-xp-balloon]");
  const taskList = stage.querySelector("[data-xp-task-list]");
  const routeTask = stage.querySelector("[data-xp-window-task]");
  const task = routeTask.cloneNode(true);
  task.removeAttribute("data-xp-window-task");
  task.setAttribute("aria-controls", "xp-feedback");
  const desktopControls = [
    stage.querySelector("[data-xp-workspace]"),
    stage.querySelector("[data-xp-start]"),
    stage.querySelector(".xp-tray"),
    routeTask,
  ];
  const controls = [...dialog.querySelectorAll("button")];
  const closeButtons = dialog.querySelectorAll("[data-xp-feedback-close]");
  const minimize = dialog.querySelector("[data-xp-feedback-minimize]");
  const titlebar = dialog.querySelector(".xp-titlebar");
  const { reset: centerDialog } = setupTitlebarDrag(stage, dialog, titlebar, layer);
  let trigger;
  let balloonTrigger;
  let balloonTimer;

  function setDialogVisible(visible) {
    layer.hidden = !visible;
    for (const element of desktopControls) element.inert = visible;
    task.setAttribute("aria-pressed", String(visible));
    if (visible) closeButtons[1].focus({ preventScroll: true });
  }

  function closeDialog() {
    setDialogVisible(false);
    task.remove();
    const restore =
      trigger?.isConnected && !trigger.closest("[hidden], [inert]")
        ? trigger
        : routeTask;
    restore.focus({ preventScroll: true });
    trigger = undefined;
  }

  function toggleDialog() {
    setDialogVisible(layer.hidden);
    if (layer.hidden) task.focus();
  }
  task.addEventListener("click", toggleDialog);
  minimize.addEventListener("click", toggleDialog);
  closeButtons.forEach(button => button.addEventListener("click", closeDialog));
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
    } else if (
      event.key === "Enter" &&
      event.target.matches("[data-xp-feedback-close]")
    ) {
      event.preventDefault();
    } else if (event.key === "Tab") {
      event.preventDefault();
      const index = controls.indexOf(document.activeElement);
      controls[
        (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
      ].focus();
    }
  });

  dialog.addEventListener("keyup", event => {
    if (event.key === "Enter" && event.target.matches("[data-xp-feedback-close]")) {
      event.preventDefault();
      closeDialog();
    }
  });

  window.addEventListener("xp3d:dialog", ({ detail }) => {
    if (
      !detail ||
      !["error", "success", "first-blood", "warning"].includes(detail.kind)
    )
      return;
    const { kind, title, message, banner } = detail;
    if (!task.isConnected) trigger = detail.returnFocus || document.activeElement;
    stage.querySelector("[data-xp-start]").open = false;
    const defaultTitle =
      kind === "first-blood"
        ? dialog.dataset.firstBloodTitle
        : dialog.dataset[`${kind}Title`];
    const displayTitle = title || defaultTitle;
    dialog.dataset.kind = kind;
    dialog.querySelector("h2").textContent = displayTitle;
    dialog.querySelector("p").textContent = message ?? "";
    const bannerElement = dialog.querySelector("[data-xp-feedback-banner]");
    bannerElement.textContent = banner ?? "";
    bannerElement.hidden = !banner;
    task.querySelector("span").textContent = displayTitle;
    const glyph = kind === "first-blood" ? "success" : kind;
    task.querySelector("use").setAttribute("href", `#xp-icon-${glyph}`);
    taskList.append(task);
    centerDialog();
    setDialogVisible(true);
    if (kind === "error" && !reducedMotion.matches) {
      dialog.animate?.(
        [0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })),
        { duration: 240, easing: "ease-out" },
      );
    }
    play(kind);
  });

  function closeBalloon() {
    clearTimeout(balloonTimer);
    const restoreFocus = balloon.contains(document.activeElement);
    balloon.hidden = true;
    if (restoreFocus) {
      const restore =
        balloonTrigger?.isConnected && !balloonTrigger.closest("[hidden], [inert]")
          ? balloonTrigger
          : routeTask;
      restore.focus({ preventScroll: true });
    }
  }

  balloon
    .querySelector("[data-xp-balloon-close]")
    .addEventListener("click", closeBalloon);
  const scheduleBalloonClose = () => {
    clearTimeout(balloonTimer);
    balloonTimer = setTimeout(closeBalloon, 5000);
  };
  balloon.addEventListener("focusin", () => clearTimeout(balloonTimer));
  balloon.addEventListener("focusout", scheduleBalloonClose);
  window.addEventListener("xp3d:balloon", ({ detail }) => {
    if (!detail) return;
    if (!balloon.contains(document.activeElement))
      balloonTrigger = document.activeElement;
    balloon.hidden = false;
    balloon.querySelector("strong").textContent = detail.title ?? "";
    balloon.querySelector("p").textContent = detail.message ?? "";
    if (!balloon.contains(document.activeElement)) scheduleBalloonClose();
  });
}

export function setupDesktop(CTFd) {
  const stage = document.querySelector("[data-xp-stage]");
  if (!stage) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const audio = setupWorkstationAudio(stage, preferences);
  const motionEnabled = () => preferences.get("camera-motion") !== "off";
  const setBootViewReady = setupWorkstationBoot(stage, audio.unlock, motionEnabled);
  const viewReady = setupWorkstationView(stage, preferences, motionEnabled());
  setBootViewReady?.(viewReady);
  setupStartMenu(stage, CTFd);
  setupRouteWindow(stage, reducedMotion);
  setupWindowMenu(stage);
  setupSystemInfo(stage);
  setupTray(stage);
  setupFeedback(stage, reducedMotion, audio.play);
}
