import dayjs from "dayjs";
import advancedFormat from "dayjs/plugin/advancedFormat";

// TODO: CTFd 4.0 consider removing dayjs advancedFormat
dayjs.extend(advancedFormat);

const utcFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function parseCtfTimestamp(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }

  const trimmed = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    return num < 1e12 ? num * 1000 : num;
  }

  // CTFd timestamps without an offset represent UTC.
  const isOffsetlessIso =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/i.test(trimmed);
  const parsed = Date.parse(
    isOffsetlessIso ? `${trimmed.replace(" ", "T")}Z` : trimmed,
  );
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatUtcTimestamp(value, withSeconds = false) {
  const ms = parseCtfTimestamp(value);
  if (ms === null || Number.isNaN(new Date(ms).getTime())) {
    return "";
  }

  const { year, month, day, hour, minute, second } = Object.fromEntries(
    utcFormatter.formatToParts(ms).map(({ type, value }) => [type, value]),
  );

  return `${year.padStart(4, "0")}-${month}-${day} ${hour}:${minute}${withSeconds ? `:${second}` : ""} UTC`;
}

export default () => {
  document.querySelectorAll("[data-time]").forEach($el => {
    const time = $el.getAttribute("data-time");
    const format = $el.getAttribute("data-time-format");
    if (format) {
      $el.innerText = dayjs(time).format(format);
    } else {
      $el.innerText = formatUtcTimestamp(time);
    }
  });
};
