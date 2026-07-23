import { useEffect, useState, useMemo, useCallback, Fragment } from "react";
import {
  Box, Drawer, List, Typography,
  AppBar, Toolbar, TextField, Table, TableBody, TableCell,
  TableHead, TableRow, Chip, Paper, Button, Alert, ThemeProvider
} from "@mui/material";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { animations, getColors, getMuiTheme, filterTestsByStatus, computeStats } from "./theme";
import SortIcon from "./components/SortIcon";
import TestRow from "./components/TestRow";
import WorkflowListItem from "./components/WorkflowListItem";
import StatsCards from "./components/StatsCards";
import DurationFilter from "./components/DurationFilter";
import ErrorBoundary from "./components/ErrorBoundary";
import useWorkflows from "./hooks/useWorkflows";
import useWebSocket from "./hooks/useWebSocket";

const SERVER_URL = import.meta.env.VITE_SERVER_URL;
const WS_TOKEN = import.meta.env.VITE_WS_TOKEN;
console.log("ws auth:", !!WS_TOKEN);
const WS_URL = `${SERVER_URL.replace("http", "ws")}/?token=${WS_TOKEN}`;

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const theme = isDarkMode ? "dark" : "light";
  const colors = useMemo(() => getColors(theme), [theme]);

  const { workflows, setWorkflows, fetchError, fetchWorkflowDetails } = useWorkflows(SERVER_URL, WS_TOKEN);

  const [search, setSearch] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [hoveredWorkflow, setHoveredWorkflow] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [durationRange, setDurationRange] = useState([0, 10000]);
  const [expandedTest, setExpandedTest] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: "duration", direction: "desc" });
  const [groupByError, setGroupByError] = useState(false);
  const [showDurationFilter, setShowDurationFilter] = useState(false);
  const [newlyAddedId, setNewlyAddedId] = useState(null);

  const filteredWorkflows = useMemo(() =>
    workflows.filter((wf) => {
      const nameMatch = (wf.workflow_name || "").toLowerCase().includes(search.toLowerCase());
      const idMatch = (wf.workflow_id || "").toLowerCase().includes(search.toLowerCase());
      return nameMatch || idMatch;
    }),
    [workflows, search]
  );

  const selected = workflows.find((wf) => wf.workflow_id === selectedWorkflow);

  const stats = useMemo(() => computeStats(selected?.tests), [selected]);

  const effectiveStatusFilter = useMemo(() => {
    if (!statusFilter) return null;
    if (statusFilter === "failed" && (stats.failed + stats.broken) === 0) return null;
    if (statusFilter === "passed" && stats.passed === 0) return null;
    if (statusFilter === "skipped" && stats.skipped === 0) return null;
    if (statusFilter === "rerun" && stats.rerun === 0) return null;
    return statusFilter;
  }, [statusFilter, stats]);

  const displayTests = useMemo(() => {
    if (!selected?.tests) return [];
    let tests = filterTestsByStatus(selected.tests, effectiveStatusFilter);
    tests = tests.filter((t) => t.duration >= durationRange[0] && t.duration <= durationRange[1]);
    return tests.sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (sortConfig.key === "duration") {
        return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
      }
      return sortConfig.direction === "asc"
        ? String(aVal || "").localeCompare(String(bVal || ""))
        : String(bVal || "").localeCompare(String(aVal || ""));
    });
  }, [selected, effectiveStatusFilter, sortConfig, durationRange]);

  const groupedDisplay = useMemo(() => {
    if (!groupByError) return null;
    return displayTests.reduce((acc, test) => {
      const key = test.status === "passed" ? "Passed" : (test.error || "Unknown Error");
      if (!acc[key]) acc[key] = [];
      acc[key].push(test);
      return acc;
    }, {});
  }, [displayTests, groupByError]);

  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleStatusFilterClick = useCallback((key) => {
    if (key === "failed" && (stats.failed + stats.broken) === 0) return;
    if (key === "passed" && stats.passed === 0) return;
    if (key === "skipped" && stats.skipped === 0) return;
    if (key === "rerun" && stats.rerun === 0) return;
    setStatusFilter(effectiveStatusFilter === key ? null : key);
  }, [stats, effectiveStatusFilter]);

  const handleWsMessage = useCallback((msg) => {
    if (msg.newWorkflow) {
      setNewlyAddedId(msg.newWorkflow);
      setTimeout(() => setNewlyAddedId(null), 4000);
      setTimeout(() => {
        fetchWorkflowDetails(msg.newWorkflow)
          .then((workflowData) => {
            if (workflowData) {
              setWorkflows((prev) => {
                const filtered = prev.filter((w) => w.workflow_id !== workflowData.workflow_id);
                return [workflowData, ...filtered];
              });
            }
          })
          .catch((err) => console.error("Failed to fetch workflow:", err));
      }, 300);
      return;
    }

    if (msg.workflow_id && (msg.completed || msg.test_id || msg.idle !== undefined)) {
      setWorkflows((prev) =>
        prev.map((wf) => {
          if (wf.workflow_id !== msg.workflow_id) return wf;
          if (msg.completed) return { ...wf, completed: true };
          if (msg.idle !== undefined) return { ...wf, idle: msg.idle };
          const existingTests = wf.tests || [];
          const updatedTests = existingTests.some((t) => t.test_id === msg.test_id)
            ? existingTests.map((t) => (t.test_id === msg.test_id ? { ...t, ...msg } : t))
            : [...existingTests, msg];
          return { ...wf, tests: updatedTests };
        })
      );
    }
  }, [fetchWorkflowDetails, setWorkflows]);

  const { wsConnected, wsError } = useWebSocket(WS_URL, handleWsMessage);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "f") {
        e.preventDefault();
        document.getElementById("search-input")?.focus();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const currentIndex = filteredWorkflows.findIndex((w) => w.workflow_id === hoveredWorkflow);
        const newIndex = e.key === "ArrowDown"
          ? currentIndex === -1 ? 0 : Math.min(currentIndex + 1, filteredWorkflows.length - 1)
          : Math.max(currentIndex - 1, 0);
        if (filteredWorkflows[newIndex]) {
          setHoveredWorkflow(filteredWorkflows[newIndex].workflow_id);
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && hoveredWorkflow) {
        e.preventDefault();
        setSelectedWorkflow(hoveredWorkflow);
        setStatusFilter(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredWorkflows, hoveredWorkflow]);

  return (
    <ThemeProvider theme={getMuiTheme(theme)}>
      <ErrorBoundary>
      <Box sx={{ display: "flex", height: "100vh", bgcolor: colors.rootBg, color: colors.textPrimary, flexDirection: "column" }}>
        {animations}

        {(wsError || fetchError) && (
          <Alert severity={wsError ? "warning" : "error"} sx={{ m: 1, zIndex: 1000 }}>
            {wsError || fetchError}
          </Alert>
        )}

        <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
          <Drawer
            variant="permanent"
            sx={{ width: 340, flexShrink: 0, [`& .MuiDrawer-paper`]: { width: 340, boxSizing: "border-box", bgcolor: colors.drawerBg, borderRight: `1px solid ${colors.border}`, color: colors.textPrimary } }}
          >
            <Box sx={{ p: 3, pb: 2 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 900, color: colors.textWhite, display: "flex", alignItems: "center", gap: 1 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: wsConnected ? "#10b981" : "#f43f5e" }} />
                  Workflows
                </Typography>
                <Button
                  size="small"
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  sx={{ color: colors.textSecondary, minWidth: 0, p: 1 }}
                >
                  {isDarkMode ? <Brightness7Icon fontSize="small" /> : <Brightness4Icon fontSize="small" />}
                </Button>
              </Box>
              <TextField
                id="search-input"
                fullWidth
                size="small"
                placeholder="Filter (Ctrl+F)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ mt: 3, "& .MuiOutlinedInput-root": { bgcolor: colors.rootBg, borderRadius: "10px", "& fieldset": { borderColor: colors.border } }, "& .MuiInputBase-input": { color: colors.textPrimary } }}
              />
              <Typography variant="caption" sx={{ color: colors.textMuted, mt: 1.5, display: "block" }}>
                Use arrow keys to navigate workflows, then press Enter or Space to select
              </Typography>
            </Box>
            <List sx={{ px: 2, overflowY: "auto" }}>
              {filteredWorkflows.map((wf) => {
                const wfStats = computeStats(wf.tests);
                return (
                  <WorkflowListItem
                    key={wf.workflow_id}
                    wf={wf}
                    wfStats={wfStats}
                    isSelected={wf.workflow_id === selectedWorkflow}
                    isHovered={wf.workflow_id === hoveredWorkflow}
                    isNew={wf.workflow_id === newlyAddedId}
                    colors={colors}
                    theme={theme}
                    onSelect={setSelectedWorkflow}
                    onHover={setHoveredWorkflow}
                    onLeave={() => setHoveredWorkflow(null)}
                  />
                );
              })}
            </List>
          </Drawer>

          <Box component="main" sx={{ flexGrow: 1, display: "flex", flexDirection: "column", minWidth: 0, bgcolor: colors.rootBg }}>
            <AppBar position="static" elevation={0} sx={{ bgcolor: colors.rootBg, borderBottom: `1px solid ${colors.borderLight}` }}>
              <Toolbar sx={{ display: "flex", justifyContent: "center", position: "relative" }}>
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: "1.1rem", position: "absolute", left: 24 }}>
                  {selected ? `${selected.workflow_name || "Workflow"} (${selected.workflow_id})` : "Select Report"}
                </Typography>
                <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                  {selected && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setGroupByError(!groupByError)}
                      sx={{ color: groupByError ? "#6366f1" : colors.textSecondary, borderColor: groupByError ? "#6366f1" : colors.borderLight, fontSize: "0.65rem", fontWeight: 800 }}
                    >
                      {groupByError ? "Ungroup" : "Group by Error"}
                    </Button>
                  )}
                  {selected && !selected.completed && !selected.idle && (
                    <Chip
                      label="In progress"
                      size="small"
                      sx={{ bgcolor: "rgba(245, 158, 11, 0.15)", color: "#f59e0b", fontWeight: 800, animation: "pulse-chip 2s infinite ease-in-out" }}
                    />
                  )}
                  {selected && selected.idle && (
                    <Chip
                      label="Idle"
                      size="small"
                      sx={{ bgcolor: "rgba(244, 63, 94, 0.15)", color: "#f43f5e", fontWeight: 800 }}
                    />
                  )}
                </Box>
              </Toolbar>
            </AppBar>

            <Box sx={{ p: 4, overflow: "auto", flex: 1 }}>
              {selected ? (
                <Box>
                  <StatsCards
                    stats={stats}
                    statusFilter={effectiveStatusFilter}
                    colors={colors}
                    onFilterClick={handleStatusFilterClick}
                  />

                  {!showDurationFilter && (
                    <Box sx={{ display: "flex", gap: 1, mb: 3, width: "100%", justifyContent: "center" }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setShowDurationFilter(true)}
                        sx={{ color: colors.textSecondary, borderColor: colors.borderLight, fontSize: "0.65rem", fontWeight: 800 }}
                      >
                        Duration Filter
                      </Button>
                    </Box>
                  )}

                  {showDurationFilter && (
                    <DurationFilter
                      tests={selected.tests || []}
                      statusFilter={effectiveStatusFilter}
                      colors={colors}
                      onClose={() => setShowDurationFilter(false)}
                      onDurationChange={setDurationRange}
                    />
                  )}

                  <Paper elevation={0} sx={{ borderRadius: "16px", overflow: "hidden", bgcolor: colors.rootBg, border: `1px solid ${colors.borderLight}` }}>
                    <Table size="small" sx={{ tableLayout: "fixed" }} stickyHeader>
                      <TableHead>
                        <TableRow sx={{ "& th": { bgcolor: colors.headerBg, borderBottom: "none", color: colors.textSecondary, fontWeight: 800, fontSize: "0.75rem", cursor: "pointer" } }}>
                          <TableCell sx={{ width: "30%" }} onClick={() => handleSort("test_id")}>
                            TEST CASE <SortIcon column="test_id" sortConfig={sortConfig} />
                          </TableCell>
                          <TableCell sx={{ width: "35%" }}>ERROR TRACE</TableCell>
                          <TableCell align="center" sx={{ width: "8%" }}>R</TableCell>
                          <TableCell align="center" sx={{ width: "12%" }} onClick={() => handleSort("status")}>
                            STATUS <SortIcon column="status" sortConfig={sortConfig} />
                          </TableCell>
                          <TableCell align="right" sx={{ width: "15%" }} onClick={() => handleSort("duration")}>
                            DURATION <SortIcon column="duration" sortConfig={sortConfig} />
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {groupByError ? (
                          Object.entries(groupedDisplay || {}).map(([errorGroup, tests]) => (
                            <Fragment key={errorGroup}>
                              <TableRow sx={{ bgcolor: colors.groupHeaderBg }}>
                                <TableCell colSpan={5} sx={{ py: 1, px: 2, borderBottom: `1px solid ${colors.divider}` }}>
                                  <Typography sx={{ color: errorGroup === "Passed" ? "#10b981" : "#fb7185", fontSize: "0.7rem", fontWeight: 800 }}>
                                    {errorGroup === "Passed" ? "✓ PASSED TESTS" : `✕ ${errorGroup.substring(0, 100)}...`} ({tests.length})
                                  </Typography>
                                </TableCell>
                              </TableRow>
                              {tests.map(test => <TestRow key={test.test_id} test={test} expandedTest={expandedTest} setExpandedTest={setExpandedTest} colors={colors} />)}
                            </Fragment>
                          ))
                        ) : (
                          displayTests.map((test) => <TestRow key={test.test_id} test={test} expandedTest={expandedTest} setExpandedTest={setExpandedTest} colors={colors} />)
                        )}
                      </TableBody>
                    </Table>
                  </Paper>
                </Box>
              ) : (
                <Box sx={{ height: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: 0.5 }}>
                  <Box sx={{ width: 48, height: 48, border: `2px dashed ${colors.divider}`, borderRadius: "12px", mb: 2 }} />
                  <Typography variant="body1">Select a workflow from the left pane</Typography>
                </Box>
              )}
            </Box>
          </Box>
        </Box>
      </Box>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
