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

const THEME_SHARED = {
  error: "#ba1a1a",
  onError: "#ffffff",
  errorContainer: "#ffdad6",
  onErrorContainer: "#93000a",
  tertiary: "#f59e0b",
  onTertiary: "#ffffff",
  failed: "#f43f5e",
  broken: "#f59e0b",
  skipped: "#94a3b8",
  rerun: "#6366f1",
  idle: "#f43f5e",
  inProgress: "#f59e0b",
};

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
    passed: "#10b981",
    ...THEME_SHARED,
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
    passed: "#4edea3",
    ...THEME_SHARED,
  },
};

const COLOR_PALETTES = {
  dark: {
    rootBg: "#0b0e14",
    drawerBg: "#0f172a",
    surfaceBg: "#111827",
    selectedBg: "#1e293b",
    hoverBg: "#2d3b52",
    border: "#1e293b",
    borderLight: "#1f2937",
    borderSelected: "#312e81",
    borderHover: "#4a5f7f",
    textPrimary: "#e2e8f0",
    textSecondary: "#94a3b8",
    textMuted: "#64748b",
    textWhite: "#fff",
    headerBg: "#1f2937",
    divider: "#334155",
    tableRowHover: "#1e293b80",
    tableRowExpanded: "#1e293b40",
    errorBg: "#020617",
    errorBorder: "#1e293b",
    groupHeaderBg: "#1e293b40",
    groupHeaderBorder: "#334155",
    sliderRail: "#334155",
    testIdText: "#f5f5f5",
    durationText: "#475569",
    errorTraceBg: "#020617",
    errorTraceBorder: "#1e293b",
    errorTraceText: "#cbd5e1",
    filePathColor: "#38bdf8",
    numberColor: "#a78bfa",
    errorKeywordColor: "#fb7185",
    expectedColor: "#4ade80",
  },
  light: {
    rootBg: "#f7f9fb",
    drawerBg: "#eceef0",
    surfaceBg: "#f2f4f6",
    selectedBg: "#e6e8ea",
    hoverBg: "#c6c6cd",
    border: "#c6c6cd",
    borderLight: "#d6d6dd",
    borderSelected: "#8083ff",
    borderHover: "#908fa0",
    textPrimary: "#191c1e",
    textSecondary: "#45464d",
    textMuted: "#76777d",
    textWhite: "#000",
    headerBg: "#e6e8ea",
    divider: "#d6d6dd",
    tableRowHover: "#e6e8ea80",
    tableRowExpanded: "#e6e8ea40",
    errorBg: "#fef2f2",
    errorBorder: "#fecaca",
    groupHeaderBg: "#e6e8ea40",
    groupHeaderBorder: "#c6c6cd",
    sliderRail: "#c6c6cd",
    testIdText: "#1f2937",
    durationText: "#64748b",
    errorTraceBg: "#fef2f2",
    errorTraceBorder: "#fecaca",
    errorTraceText: "#475569",
    filePathColor: "#0284c7",
    numberColor: "#7c3aed",
    errorKeywordColor: "#e11d48",
    expectedColor: "#16a34a",
  },
};

export function getColors(mode) {
  return COLOR_PALETTES[mode === "dark" ? "dark" : "light"];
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
