import Alpine from "alpinejs";
import CTFd from "./index";
import { getOption } from "./utils/graphs/echarts/scoreboard";
import { embed } from "./utils/graphs/echarts";

window.Alpine = Alpine;
window.CTFd = CTFd;

const scoreboardUpdateInterval = window.scoreboardUpdateInterval || 300000;

Alpine.data("Scoreboard", () => {
  let chart;
  let chartData;
  let resize;
  let timer;
  let listRequest;
  let graphRequest = 0;
  let destroyed = false;

  return {
    tab: "standings",
    standings: [],
    brackets: [],
    activeBracket: null,
    standingsLoading: true,
    standingsError: false,
    graphLoading: true,
    graphError: false,
    hasGraph: false,

    get visibleStandings() {
      return this.standings.filter(
        standing =>
          this.activeBracket === null ||
          String(standing.bracket_id) === String(this.activeBracket),
      );
    },

    get hasScores() {
      return this.visibleStandings.some(
        standing =>
          Number(standing.score) !== 0 && Number.isFinite(Number(standing.score)),
      );
    },

    isSelf(standing) {
      const account =
        CTFd.config.userMode === "teams" ? window.init?.teamId : window.init?.userId;
      return (
        account != null &&
        Number(account) > 0 &&
        Number(account) === Number(standing.account_id)
      );
    },

    selectTab(tab, focus = false) {
      this.tab = tab;
      Alpine.nextTick(() => {
        if (tab === "graph") {
          this.drawGraph();
          this.resizeGraph();
        }
        if (focus)
          this.$el
            .querySelector(tab === "graph" ? "#xp-graph-tab" : "#xp-standings-tab")
            .focus();
      });
    },

    handleTabKey(event) {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const tab =
        event.key === "Home"
          ? "standings"
          : event.key === "End"
            ? "graph"
            : this.tab === "standings"
              ? "graph"
              : "standings";
      this.selectTab(tab, true);
    },

    setBracket(bracket) {
      if (this.activeBracket === bracket) return;
      this.activeBracket = bracket;
      this.hasGraph = false;
      this.graphLoading = true;
      chartData = undefined;
      this.refreshGraph();
    },

    drawGraph() {
      if (
        destroyed ||
        this.tab !== "graph" ||
        !this.hasGraph ||
        !chartData ||
        !this.$refs.scoregraph.clientWidth
      )
        return;
      const option = getOption(
        CTFd.config.userMode,
        chartData,
        window.scoreboardChartOptions,
      );
      if (chart) chart.setOption(option, true);
      else chart = embed(this.$refs.scoregraph, option, { autoResize: false });
    },

    resizeGraph() {
      if (!this.$refs.scoregraph.clientWidth) return;
      if (!chart) this.drawGraph();
      chart?.resize();
    },

    async refreshGraph() {
      const request = ++graphRequest;
      try {
        const data = await CTFd.pages.scoreboard.getScoreboardDetail(
          10,
          this.activeBracket,
        );
        if (destroyed || request !== graphRequest) return;
        if (!data || typeof data !== "object")
          throw new Error("Invalid scoreboard history");
        this.graphError = false;
        chartData = data;
        this.hasGraph = Object.keys(data).length > 0;
        Alpine.nextTick(() => this.drawGraph());
      } catch {
        if (!destroyed && request === graphRequest) this.graphError = true;
      } finally {
        if (!destroyed && request === graphRequest) this.graphLoading = false;
      }
    },

    refreshStandings() {
      if (listRequest) return;
      listRequest = Promise.all([
        CTFd.pages.scoreboard.getBrackets(CTFd.config.userMode),
        CTFd.pages.scoreboard.getScoreboard(),
      ])
        .then(([brackets, standings]) => {
          if (destroyed) return;
          if (!Array.isArray(brackets) || !Array.isArray(standings))
            throw new Error("Invalid scoreboard");
          this.brackets = brackets;
          this.standings = standings;
          this.standingsError = false;
        })
        .catch(() => {
          if (!destroyed) this.standingsError = true;
        })
        .finally(() => {
          listRequest = undefined;
          if (!destroyed) this.standingsLoading = false;
        });
    },

    init() {
      const refresh = () => {
        this.refreshStandings();
        this.refreshGraph();
      };
      refresh();
      timer = window.setInterval(refresh, scoreboardUpdateInterval);
      resize = new ResizeObserver(() => this.resizeGraph());
      resize.observe(this.$refs.scoregraph);
    },

    destroy() {
      destroyed = true;
      window.clearInterval(timer);
      resize?.disconnect();
      chart?.dispose();
    },
  };
});

Alpine.start();
