const entrySessionKey = "xp3d:entered";

export function setupWorkstationBoot(stage, unlockAudio, motionEnabled) {
  const boot = stage.querySelector("[data-xp-boot]");
  if (!boot?.showModal) return;

  try {
    if (sessionStorage.getItem(entrySessionKey)) return;
  } catch {
    // A blocked session store still allows entry for the current page.
  }

  let entered = false;
  let viewReady;
  boot.addEventListener("cancel", event => event.preventDefault());
  boot.addEventListener("click", async event => {
    if (entered || !event.isTrusted || event.target.closest("a")) return;
    entered = true;
    // Invoke resume during the native click, including keyboard-activated clicks.
    void unlockAudio();
    try {
      sessionStorage.setItem(entrySessionKey, "1");
    } catch {
      // The current document can still continue.
    }

    boot.setAttribute("aria-busy", "true");
    await viewReady;

    stage.dispatchEvent(new Event("xp3d:entered"));
    if (motionEnabled() && !document.hidden && boot.animate) {
      boot.classList.add("is-revealing");
      await boot
        .animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 480,
          easing: "ease-in-out",
          fill: "forwards",
        })
        .finished.catch(() => {});
    }
    boot.close();
    boot.removeAttribute("aria-busy");
    if (document.activeElement === document.body) {
      stage.querySelector("#main-content")?.focus({ preventScroll: true });
    }
  });

  boot.showModal();
  return ready => {
    viewReady = ready;
  };
}
