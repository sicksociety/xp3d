import { projectRectangle } from "./projection";

export function setupWorkstationView(stage, preferences, motionEnabled) {
  const desktop = stage.querySelector("[data-xp-desktop]");
  const boot = stage.querySelector("[data-xp-boot]");
  const canvas = stage.querySelector("[data-xp-scene]");
  const bezel = stage.querySelector("[data-xp-bezel]");
  const hud = stage.querySelector("[data-xp-overview-hud]");
  const overviewButton = hud.querySelector("[data-xp-free-camera]");
  const freeCameraButtons = stage.querySelectorAll("[data-xp-free-camera]");
  const trayButton = stage.querySelector(".xp-tray [data-xp-view]");
  const buttons = stage.querySelectorAll("[data-xp-view]");
  const compact = matchMedia("(max-width: 800px), (max-height: 540px)");
  const pointer = { x: 0, y: 0 };
  const orbit = { x: 0, y: 0 };
  const mouseTarget = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0 };
  const guidedView = { x: 0, y: 0, scale: 1, panX: 0, panY: 0 };
  const navigation = { ...guidedView };
  const navigationTarget = { ...navigation };
  const axes = Object.keys(guidedView);
  let freeCamera = false;
  let returningToGuide = false;
  let focusOverviewButton = false;
  let introAmount = boot?.open ? 1 : 0;
  const motionButton = stage.querySelector("[data-xp-camera-motion]");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let entryPending = Boolean(boot?.open);
  let introStart;
  let drag;
  let suppressClick = false;
  const deskSize = { width: 1024, height: 768 };
  let preference = preferences.get("view");
  const defaultView = () =>
    stage.dataset.initialView === "focus" || compact.matches ? "focus" : "desk";
  let scene;
  let sceneLoading;
  let failed = false;
  let desired = "focus";
  let frame;
  let transition;
  let lastFrame;
  let lastPointer;
  let hoverTarget = false;
  let hover = 0;
  let degaussTimer;
  let diskTimer;
  let diskActive = false;

  const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });
  const flatCorners = ({ width, height }) => [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];

  function updateButtons(mode) {
    for (const button of buttons) {
      const label =
        mode === "desk" ? button.dataset.focusLabel : button.dataset.deskLabel;
      button.disabled = failed;
      button.title = failed ? button.dataset.unavailable || label : label;
      button.setAttribute("aria-label", button.title);
      const text = button.querySelector("[data-xp-view-label]");
      if (text) text.textContent = label;
    }
  }

  function useProjection(corners, { width, height }) {
    desktop.style.width = `${width}px`;
    desktop.style.height = `${height}px`;
    desktop.style.transform = projectRectangle(width, height, corners);
  }

  function drawScene(now = performance.now(), zoom = 0) {
    const { width, height } = size();
    return scene.draw({
      width,
      height,
      orbit,
      navigation,
      mouseOffset: mouse,
      now,
      motion: motionEnabled && !entryPending,
      zoom,
      hover,
      exploring: freeCamera || returningToGuide,
      entry: introAmount,
    });
  }

  function placeControls(corners) {
    bezel.style.transform = projectRectangle(
      bezel.offsetWidth,
      bezel.offsetHeight,
      corners,
    );
  }

  function paintOverview(now) {
    const projection = drawScene(now);
    stage.classList.toggle("is-crt-obscured", !projection);
    if (!projection) return;
    useProjection(projection.corners, deskSize);
    placeControls(projection.controls);
  }

  function deskIsActive() {
    return (
      stage.dataset.view === "desk" &&
      !transition &&
      !entryPending &&
      !boot?.open &&
      !document.hidden
    );
  }

  function syncDiskLight() {
    clearTimeout(diskTimer);
    diskActive = false;
    scene?.setDiskActivity(false);
    if (deskIsActive() && motionEnabled) diskTimer = setTimeout(pulseDiskLight, 2100);
  }

  function pulseDiskLight() {
    if (!deskIsActive() || !motionEnabled) return;
    diskActive = !diskActive;
    scene.setDiskActivity(diskActive);
    requestDraw();
    diskTimer = setTimeout(pulseDiskLight, diskActive ? 125 : 2750);
  }

  function setMode(mode) {
    const studioHasFocus =
      bezel.contains(document.activeElement) || hud.contains(document.activeElement);
    stage.dataset.view = mode;
    lastPointer = undefined;
    transition = undefined;
    stage.classList.remove("is-camera-transitioning");
    desktop.style.removeProperty("--xp-crt-glass");
    canvas.style.opacity = "";
    bezel.style.opacity = "";
    const focus = mode === "focus";
    canvas.hidden = focus;
    bezel.hidden = focus;
    updateCameraControls();
    if (focus) stage.classList.remove("is-crt-obscured");
    hud.hidden = focus || entryPending;
    if (focus) hud.classList.remove("is-entering");
    setHover(false);
    canvas.classList.remove("is-focus-target");
    desktop.classList.remove("is-focus-target");
    updateButtons(mode);
    syncDiskLight();
    stage.dispatchEvent(new Event("xp3d:view"));

    if (focus) {
      desktop.style.removeProperty("width");
      desktop.style.removeProperty("height");
      desktop.style.removeProperty("transform");
      if (studioHasFocus) {
        const target = failed ? desktop.querySelector("main") : trayButton;
        target?.focus({ preventScroll: true });
      }
    } else if (!document.hidden) {
      paintOverview();
      requestDraw();
      if (focusOverviewButton || document.activeElement === trayButton)
        overviewButton.focus({ preventScroll: true });
      focusOverviewButton = false;
    }
  }

  function requestDraw() {
    if (frame || document.hidden || (stage.dataset.view !== "desk" && !transition))
      return;
    frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = undefined;
    if (document.hidden || (stage.dataset.view !== "desk" && !transition)) return;
    if (introStart !== undefined) {
      const progress = clamp((now - introStart) / 720, 0, 1);
      introAmount = (1 - progress) ** 3;
      paintOverview(now);
      if (progress < 1) requestDraw();
      else finishIntro();
      return;
    }
    if (transition) {
      const { start, from, to, mode, duration } = transition;
      const time = Math.min(Math.max((now - start) / duration, 0), 1);
      const ease = time * time * (3 - 2 * time);
      hover = 0;
      const zoom = from + (to - from) * ease;
      transition.zoom = zoom;
      const viewport = size();
      const flat = flatCorners(viewport);
      const projection = drawScene(now, zoom);
      const blend = Math.max(0, (zoom - 0.7) / 0.3);
      const flatten = blend * blend * (3 - 2 * blend);
      const interpolate = (a, b) => a + (b - a) * flatten;
      const next = projection.corners.map(([x, y], i) => [
        interpolate(x, flat[i][0]),
        interpolate(y, flat[i][1]),
      ]);
      useProjection(next, {
        width: interpolate(deskSize.width, viewport.width),
        height: interpolate(deskSize.height, viewport.height),
      });
      placeControls(projection.controls);
      stage.classList.add("is-camera-transitioning");
      desktop.style.setProperty("--xp-crt-glass", 1 - flatten);
      canvas.style.opacity = 1 - flatten;
      // Fade the hardware labels before their projected plane crosses the live desktop.
      bezel.style.opacity = Math.max(0, 1 - blend * 3);
      if (time < 1) requestDraw();
      else setMode(mode);
      return;
    }

    const elapsed = clamp(now - (lastFrame ?? now - 16), 0, 40);
    lastFrame = now;
    const damping = 1 - Math.exp(-elapsed / 105);
    const blend = motionEnabled ? damping : 1;
    for (const axis of ["x", "y"]) orbit[axis] += (pointer[axis] - orbit[axis]) * blend;
    for (const key of axes) {
      const remaining = navigationTarget[key] - navigation[key];
      navigation[key] += Math.abs(remaining) < 0.001 ? remaining : remaining * blend;
    }
    if (returningToGuide && axes.every(key => navigation[key] === guidedView[key])) {
      returningToGuide = false;
      updateCameraControls();
    }
    const followMouse = (current, target) =>
      Math.abs(target - current) < 0.001
        ? target
        : current + (target - current) * damping;
    mouse.x = followMouse(mouse.x, mouseTarget.x);
    mouse.y = followMouse(mouse.y, mouseTarget.y);
    hover += (Number(hoverTarget) - hover) * damping;
    paintOverview(now);
    if (deskIsActive() && motionEnabled) requestDraw();
  }

  function finishIntro() {
    introStart = undefined;
    entryPending = false;
    introAmount = 0;
    if (stage.dataset.view === "desk") {
      hud.hidden = false;
      if (motionEnabled) hud.classList.add("is-entering");
    }
    syncDiskLight();
    requestDraw();
  }

  function startIntro() {
    if (!motionEnabled || document.hidden) {
      finishIntro();
      return;
    }
    introStart = performance.now();
    requestDraw();
  }

  function fail() {
    failed = true;
    freeCamera = returningToGuide = false;
    focusOverviewButton = false;
    finishIntro();
    desired = "focus";
    setMode("focus");
  }

  async function switchTo(mode, animate) {
    desired = mode;
    if (mode === "desk") {
      if (failed) return;
      if (!scene) {
        try {
          sceneLoading ||= import("./scene").then(({ createWorkstation }) =>
            createWorkstation(canvas, stage.dataset),
          );
          scene = await sceneLoading;
        } catch (error) {
          console.warn("3D workstation unavailable", error);
          fail();
          return;
        }
      }
    }

    if (desired !== mode) return;
    if (!transition && stage.dataset.view === mode) return;
    if (!animate || !motionEnabled || document.hidden) {
      setMode(mode);
      return;
    }

    endDrag();
    canvas.hidden = false;
    if (bezel.contains(document.activeElement) || hud.contains(document.activeElement))
      trayButton.focus({ preventScroll: true });
    bezel.hidden = false;
    bezel.inert = true;
    stage.classList.remove("is-crt-obscured");
    hud.hidden = true;
    const from = transition?.zoom ?? (stage.dataset.view === "desk" ? 0 : 1);
    const to = mode === "desk" ? 0 : 1;
    const duration = Math.max(
      140,
      Math.abs(to - from) * (mode === "focus" ? 620 : 520),
    );
    transition = {
      duration,
      start: performance.now(),
      mode,
      from,
      zoom: from,
      to,
    };
    setHover(false);
    stage.dispatchEvent(new CustomEvent("xp3d:view", { detail: { mode, duration } }));
    syncDiskLight();
    if (from === 1) bezel.style.opacity = canvas.style.opacity = 0;
    updateButtons(mode);
    requestDraw();
  }

  function selectView(mode) {
    if (mode === "focus" && (freeCamera || returningToGuide)) return;
    preference = mode;
    preferences.set("view", mode);
    switchTo(mode, true);
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      selectView(desired === "desk" ? "focus" : "desk");
    });
  }

  function updateCameraControls() {
    const exploring = freeCamera || returningToGuide;
    const suspended = stage.dataset.view === "desk" && exploring;
    stage.classList.toggle("is-exploring", suspended);
    desktop.inert = suspended;
    bezel.inert = suspended || Boolean(transition);
    for (const button of freeCameraButtons) {
      button.disabled = failed;
      button.setAttribute("aria-pressed", String(freeCamera));
    }
  }

  function setFreeCamera(enabled) {
    endDrag();
    freeCamera = enabled;
    resetMouse();
    if (!enabled) {
      // Return by the shorter path even after several complete revolutions.
      navigation.x = Math.atan2(Math.sin(navigation.x), Math.cos(navigation.x));
      Object.assign(navigationTarget, guidedView);
      returningToGuide = motionEnabled;
    } else {
      returningToGuide = false;
      if (desired !== "desk") {
        focusOverviewButton = true;
        selectView("desk");
      }
    }
    updateCameraControls();
    requestDraw();
  }

  for (const button of freeCameraButtons) {
    button.addEventListener("click", () => setFreeCamera(!freeCamera));
  }

  function hitsDesk(event, monitorOnly = false) {
    if (!deskIsActive()) return false;
    const rect = canvas.getBoundingClientRect();
    return scene.hitsDesk(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
      monitorOnly,
    );
  }

  function setHover(active) {
    hoverTarget = active;
    stage.classList.toggle("is-hovering-workstation", active);
    if (!motionEnabled) hover = Number(active);
  }

  const desktopControls =
    "a, button, input, select, textarea, label, summary, [contenteditable], [role=dialog], [role=alertdialog]";

  canvas.addEventListener("click", event => {
    if (!suppressClick && !freeCamera && !returningToGuide && hitsDesk(event, true)) {
      selectView("focus");
    }
  });
  canvas.addEventListener("dblclick", event => {
    if (!suppressClick && !freeCamera && !returningToGuide && hitsDesk(event)) {
      selectView("focus");
    }
  });
  desktop.addEventListener("click", event => {
    if (
      desired === "desk" &&
      !freeCamera &&
      !returningToGuide &&
      deskIsActive() &&
      !event.defaultPrevented &&
      !event.target.closest(desktopControls)
    )
      selectView("focus");
  });
  window.addEventListener("keydown", event => {
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      event.isComposing ||
      boot?.open ||
      (desired !== "focus" && !freeCamera) ||
      failed ||
      (compact.matches && !scene) ||
      event.target.closest?.("select, details") ||
      stage.querySelector(
        ".modal.show, details[open], [data-xp-feedback-layer]:not([hidden]), .xp-challenge-layer:not([style*='display: none'])",
      )
    )
      return;
    event.preventDefault();
    if (freeCamera) setFreeCamera(false);
    else selectView("desk");
  });

  stage.querySelector("[data-xp-degauss]").addEventListener("click", () => {
    desktop.classList.remove("is-degaussing");
    void desktop.offsetWidth;
    desktop.classList.add("is-degaussing");
    clearTimeout(degaussTimer);
    degaussTimer = setTimeout(() => desktop.classList.remove("is-degaussing"), 590);
  });

  function trackMouse(event) {
    if (!deskIsActive()) return;
    if (event.type === "pointermove" && event.pointerType !== "mouse") return;
    if (event.sourceCapabilities?.firesTouchEvents) return;
    const { clientX, clientY, target } = event;
    if (
      lastPointer?.x === clientX &&
      lastPointer.y === clientY &&
      lastPointer.target === target
    )
      return;
    lastPointer = { x: clientX, y: clientY, target };

    if (drag) {
      if (event.type === "pointermove" && event.pointerId === drag.id) {
        const dx = clientX - drag.x;
        const dy = clientY - drag.y;
        if (!suppressClick && Math.hypot(dx, dy) < 5) return;
        if (!suppressClick) {
          suppressClick = true;
          canvas.setPointerCapture(drag.id);
          canvas.classList.add("is-orbiting");
        }
        if (drag.pan) {
          const unitsPerPixel = (12 * navigationTarget.scale) / stage.clientHeight;
          navigationTarget.panX = clamp(drag.panX - dx * unitsPerPixel, -14, 14);
          navigationTarget.panY = clamp(drag.panY + dy * unitsPerPixel, -6, 10);
        } else {
          navigationTarget.x = drag.orbitX - dx * 0.0075;
          navigationTarget.y = clamp(drag.orbitY + dy * 0.004, -0.28, 0.93);
        }
        requestDraw();
      }
      return;
    }

    if (freeCamera || returningToGuide) return;

    const overScreen = desktop.contains(target);
    const overHardware = bezel.contains(target);
    setHover(
      overScreen || overHardware || (target === canvas && hitsDesk(event, true)),
    );
    canvas.classList.toggle("is-focus-target", target === canvas && hoverTarget);
    desktop.classList.toggle(
      "is-focus-target",
      overScreen && !target.closest(desktopControls),
    );
    if (motionEnabled) {
      const rect = stage.getBoundingClientRect();
      mouseTarget.x = Math.max(
        -1,
        Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1),
      );
      mouseTarget.y = Math.max(
        -1,
        Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1),
      );
      pointer.x = mouseTarget.x * 0.8;
      pointer.y = mouseTarget.y * 0.45;
    }
    requestDraw();
  }

  function resetMouse() {
    lastPointer = undefined;
    setHover(false);
    canvas.classList.remove("is-focus-target");
    desktop.classList.remove("is-focus-target");
    pointer.x = pointer.y = mouseTarget.x = mouseTarget.y = 0;
    requestDraw();
  }

  canvas.addEventListener("pointerdown", event => {
    if (!deskIsActive()) return;
    suppressClick = false;
    if (!freeCamera || event.pointerType !== "mouse" || ![0, 2].includes(event.button))
      return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      orbitX: navigationTarget.x,
      orbitY: navigationTarget.y,
      pan: event.button === 2,
      panX: navigationTarget.panX,
      panY: navigationTarget.panY,
    };
  });

  function endDrag() {
    if (!drag) return;
    const id = drag.id;
    drag = undefined;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.classList.remove("is-orbiting");
  }

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    window.addEventListener(
      type,
      event => {
        if (event.pointerId === drag?.id) endDrag();
      },
      true,
    );
  }
  window.addEventListener("blur", endDrag);
  canvas.addEventListener("contextmenu", event => {
    if (freeCamera) event.preventDefault();
  });
  canvas.addEventListener(
    "wheel",
    event => {
      if (
        !freeCamera ||
        !deskIsActive() ||
        event.ctrlKey ||
        event.metaKey ||
        !event.deltaY
      )
        return;
      event.preventDefault();
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
      const delta = clamp(event.deltaY * unit, -160, 160);
      navigationTarget.scale = clamp(
        navigationTarget.scale + delta * 0.0013,
        0.53,
        2.4,
      );
      requestDraw();
    },
    { passive: false },
  );

  window.addEventListener("pointermove", trackMouse, { capture: true, passive: true });
  window.addEventListener("mousemove", trackMouse, { capture: true, passive: true });
  window.addEventListener("mouseout", event => {
    if (!event.relatedTarget) resetMouse();
  });
  window.addEventListener("blur", resetMouse);
  window.addEventListener(
    "keydown",
    event => {
      if (
        deskIsActive() &&
        motionEnabled &&
        !event.repeat &&
        scene.pressKey(event.code, performance.now())
      )
        requestDraw();
    },
    { capture: true, passive: true },
  );

  function resize() {
    if (transition) setMode(transition.mode);
    else if (stage.dataset.view === "desk" && !document.hidden) {
      // Commit the renderer size and DOM projection before the resized frame paints.
      paintOverview();
    }
  }

  new ResizeObserver(resize).observe(stage);
  compact.addEventListener("change", () => {
    if (!preference && !freeCamera) switchTo(defaultView(), false);
  });
  function updateMotion() {
    stage.dataset.cameraMotion = motionEnabled ? "on" : "off";
    motionButton?.setAttribute("aria-pressed", String(motionEnabled));
  }

  motionButton?.addEventListener("click", () => {
    motionEnabled = !motionEnabled;
    if (motionEnabled) preferences.remove("camera-motion");
    else preferences.set("camera-motion", "off");
    updateMotion();
    syncDiskLight();
    resetMouse();
    if (!motionEnabled && transition) setMode(transition.mode);
  });
  updateMotion();
  stage.addEventListener("xp3d:entered", () => {
    if (stage.dataset.view === "desk") startIntro();
    else finishIntro();
  });
  document.addEventListener("visibilitychange", () => {
    syncDiskLight();
    if (document.hidden && transition) setMode(transition.mode);
    else if (document.hidden && introStart !== undefined) finishIntro();
    else requestDraw();
  });
  boot?.addEventListener(
    "close",
    () => {
      syncDiskLight();
      requestDraw();
    },
    { once: true },
  );
  canvas.addEventListener("webglcontextlost", fail);

  updateButtons("focus");
  if ((preference || defaultView()) === "desk")
    return switchTo("desk", false).catch(error => {
      console.warn("3D workstation unavailable", error);
      fail();
    });
}
