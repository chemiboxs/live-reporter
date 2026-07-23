import { GlobalStyles, createTheme } from "@mui/material";

export const STATUS_COLORS = {
  passed: "#10b981",
  failed: "#f43f5e",
  broken: "#f59e0b",
  skipped: "#94a3b8",
  rerun: "#6366f1",
  idle: "#f43f5e",
  inProgress: "#f59e0b",
  groupHeaderPassed: "#10b981",
  groupHeaderFailed: "#fb7185",
  warning: "#f59e0b",
};

export function filterTestsByStatus(tests, statusFilter) {
  if (!tests || !statusFilter) return tests || [];
  if (statusFilter === "rerun") return tests.filter((t) => t.rerun);
  if (statusFilter === "failed") return tests.filter((t) => t.status === "failed" || t.status === "broken");
  return tests.filter((t) => t.status === statusFilter);
}

export function computeStats(tests) {
  const result = { failed: 0, broken: 0, passed: 0, skipped: 0, rerun: 0 };
  (tests || []).forEach((test) => {
    if (result[test.status] !== undefined) result[test.status]++;
    if (test.rerun) result.rerun++;
  });
  return result;
}

export const THEMES = {
  light: {
    background: "#f7f9fb",
    surfaceBright: "#f7f9fb",
    surfaceContainer: "#eceef0",
    surfaceContainerLow: "#f2f4f6",
    surfaceContainerHigh: "#e6e8ea",

    onSurface: "#191c1e",
    onSurfaceVariant: "#45464d",
    outline: "#76777d",
    outlineVariant: "#c6c6cd",

    primary: "#000000",
    onPrimary: "#ffffff",
    primaryContainer: "#131b2e",
    onPrimaryContainer: "#7c839b",

    secondary: "#10b981",
    onSecondary: "#ffffff",

    error: "#ba1a1a",
    onError: "#ffffff",
    errorContainer: "#ffdad6",
    onErrorContainer: "#93000a",

    tertiary: "#f59e0b",
    onTertiary: "#ffffff",

    passed: "#10b981",
    failed: "#f43f5e",
    broken: "#f59e0b",
    skipped: "#94a3b8",
    rerun: "#6366f1",
    idle: "#f43f5e",
    inProgress: "#f59e0b",
  },
  dark: {
    background: "#13131b",
    surfaceBright: "#393841",
    surfaceContainer: "#1f1f27",
    surfaceContainerLow: "#1b1b23",
    surfaceContainerHigh: "#292932",

    onSurface: "#e4e1ed",
    onSurfaceVariant: "#c7c4d7",
    outline: "#908fa0",
    outlineVariant: "#464554",

    primary: "#c0c1ff",
    onPrimary: "#1000a9",
    primaryContainer: "#8083ff",
    onPrimaryContainer: "#0d0096",

    secondary: "#4edea3",
    onSecondary: "#003824",

    error: "#ba1a1a",
    onError: "#ffffff",
    errorContainer: "#ffdad6",
    onErrorContainer: "#93000a",

    tertiary: "#f59e0b",
    onTertiary: "#ffffff",

    passed: "#4edea3",
    failed: "#f43f5e",
    broken: "#f59e0b",
    skipped: "#94a3b8",
    rerun: "#6366f1",
    idle: "#f43f5e",
    inProgress: "#f59e0b",
  },
};

export function getColors(mode) {
  const isDark = mode === "dark";
  return {
    rootBg: isDark ? "#0b0e14" : "#f7f9fb",
    drawerBg: isDark ? "#0f172a" : "#eceef0",
    surfaceBg: isDark ? "#111827" : "#f2f4f6",
    selectedBg: isDark ? "#1e293b" : "#e6e8ea",
    hoverBg: isDark ? "#2d3b52" : "#c6c6cd",
    border: isDark ? "#1e293b" : "#c6c6cd",
    borderLight: isDark ? "#1f2937" : "#d6d6dd",
    borderSelected: isDark ? "#312e81" : "#8083ff",
    borderHover: isDark ? "#4a5f7f" : "#908fa0",
    textPrimary: isDark ? "#e2e8f0" : "#191c1e",
    textSecondary: isDark ? "#94a3b8" : "#45464d",
    textMuted: isDark ? "#64748b" : "#76777d",
    textWhite: isDark ? "#fff" : "#000",
    headerBg: isDark ? "#1f2937" : "#e6e8ea",
    divider: isDark ? "#334155" : "#d6d6dd",
    tableRowHover: isDark ? "#1e293b80" : "#e6e8ea80",
    tableRowExpanded: isDark ? "#1e293b40" : "#e6e8ea40",
    errorBg: isDark ? "#020617" : "#fef2f2",
    errorBorder: isDark ? "#1e293b" : "#fecaca",
    groupHeaderBg: isDark ? "#1e293b40" : "#e6e8ea40",
    groupHeaderBorder: isDark ? "#334155" : "#c6c6cd",
    sliderRail: isDark ? "#334155" : "#c6c6cd",

    testIdText: isDark ? "#f5f5f5" : "#1f2937",
    durationText: isDark ? "#475569" : "#64748b",
    errorTraceBg: isDark ? "#020617" : "#fef2f2",
    errorTraceBorder: isDark ? "#1e293b" : "#fecaca",
    errorTraceText: isDark ? "#cbd5e1" : "#475569",
    filePathColor: isDark ? "#38bdf8" : "#0284c7",
    numberColor: isDark ? "#a78bfa" : "#7c3aed",
    errorKeywordColor: isDark ? "#fb7185" : "#e11d48",
    expectedColor: isDark ? "#4ade80" : "#16a34a",
  };
}

export function getMuiTheme(mode) {
  return createTheme({
    palette: {
      mode,
      ...(mode === "dark"
        ? {
            background: { default: "#0b0e14", paper: "#111827" },
            text: { primary: "#e2e8f0", secondary: "#94a3b8" },
          }
        : {
            background: { default: "#f7f9fb", paper: "#f2f4f6" },
            text: { primary: "#191c1e", secondary: "#45464d" },
          }),
    },
    components: {
      MuiTextField: {
        styleOverrides: {
          root: {
            "& .MuiOutlinedInput-root": {
              backgroundColor: mode === "dark" ? "#0b0e14" : "#fff",
              "& fieldset": {
                borderColor: mode === "dark" ? "#1e293b" : "#c6c6cd",
              },
              "& input": {
                color: mode === "dark" ? "#e2e8f0" : "#191c1e",
              },
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          outlined: {
            borderColor: mode === "dark" ? "#1f2937" : "#c6c6cd",
            color: mode === "dark" ? "#94a3b8" : "#45464d",
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 800,
          },
        },
      },
    },
  });
}

export const animations = (
  <GlobalStyles
    styles={{
      "@keyframes flash-new": {
        "0%": { backgroundColor: "rgba(99, 102, 241, 0.4)", border: "1px solid #6366f1" },
        "100%": { backgroundColor: "transparent", border: "1px solid transparent" },
      },
      "@keyframes slide-in": {
        "from": { opacity: 0, transform: "translateX(-20px)" },
        "to": { opacity: 1, transform: "translateX(0)" },
      },
      "@keyframes pulse-orange": {
        "0%": { transform: "scale(0.95)", boxShadow: "0 0 0 0 rgba(245, 158, 11, 0.7)" },
        "70%": { transform: "scale(1)", boxShadow: "0 0 0 6px rgba(245, 158, 11, 0)" },
        "100%": { transform: "scale(0.95)", boxShadow: "0 0 0 0 rgba(245, 158, 11, 0)" },
      },
      "@keyframes pulse-red": {
        "0%": { transform: "scale(0.95)" },
        "50%": { transform: "scale(1)" },
        "100%": { transform: "scale(0.95)" },
      },
      "@keyframes pulse-chip": {
        "0%": { opacity: 0.6 },
        "50%": { opacity: 1 },
        "100%": { opacity: 0.6 },
      },
      "@keyframes slide-down": {
        "from": { opacity: 0, transform: "translateY(-10px)" },
        "to": { opacity: 1, transform: "translateY(0)" },
      },
    }}
  />
);
