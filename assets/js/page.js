import Alpine from "alpinejs";
import CTFd from "./index";
import { formatUtcTimestamp, parseCtfTimestamp } from "./theme/times";

window.CTFd = CTFd;
window.Alpine = Alpine;

function formatCountdown(msRemaining) {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = n => String(n).padStart(2, "0");

  if (days > 0) {
    return `${pad(days)}D ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

Alpine.data("LandingBriefing", (showStandings = false) => ({
  showStandings,
  standingsLoading: showStandings,
  standingsError: false,
  topStandings: [],
  selfEntry: null,
  utcNow: "",
  phase: "open",
  countdownValue: "",
  startUtc: "",
  endUtc: "",
  _timerId: null,

  init() {
    this.startUtc = formatUtcTimestamp(window.init?.start);
    this.endUtc = formatUtcTimestamp(window.init?.end);

    this.tickClock();
    this._timerId = window.setInterval(() => {
      this.tickClock();
    }, 1000);

    if (this.showStandings) {
      this.loadStandingsOnce();
    }
  },

  destroy() {
    if (this._timerId !== null) {
      window.clearInterval(this._timerId);
      this._timerId = null;
    }
  },

  tickClock() {
    const now = Date.now();
    this.utcNow = formatUtcTimestamp(now, true);

    const startMs = parseCtfTimestamp(window.init?.start);
    const endMs = parseCtfTimestamp(window.init?.end);

    if (startMs !== null && now < startMs) {
      this.phase = "pending";
      this.countdownValue = formatCountdown(startMs - now);
      return;
    }

    if (endMs !== null && now >= endMs) {
      this.phase = "closed";
      this.countdownValue = "00:00:00";
      return;
    }

    if (endMs !== null) {
      this.phase = "live";
      this.countdownValue = formatCountdown(endMs - now);
      return;
    }

    this.phase = "open";
    this.countdownValue = this.utcNow.replace(" UTC", "");
  },

  isSelfEntry(entry) {
    if (!entry) {
      return false;
    }
    const mode = window.init?.userMode;
    const targetId = mode === "teams" ? window.init?.teamId : window.init?.userId;
    if (!targetId) {
      return false;
    }
    return Number(entry.account_id) === Number(targetId);
  },

  async loadStandingsOnce() {
    this.standingsLoading = true;
    this.standingsError = false;
    try {
      const rows = await CTFd.pages.scoreboard.getScoreboard();
      const normalized = Array.isArray(rows)
        ? rows.map((row, idx) => ({
            ...row,
            rank: row.pos || idx + 1,
            isSelf: this.isSelfEntry(row),
          }))
        : [];

      this.topStandings = normalized.slice(0, 8);
      this.selfEntry = normalized.find(row => row.isSelf) || null;
    } catch (error) {
      this.standingsError = true;
    } finally {
      this.standingsLoading = false;
    }
  },
}));

Alpine.start();
