import { useEffect, useState, useMemo, useRef, Fragment, useCallback } from "react";
import Tooltip from "@mui/material/Tooltip";
import {
  Box, Drawer, List, ListItem, ListItemButton, Typography,
  AppBar, Toolbar, TextField, Table, TableBody, TableCell,
  TableHead, TableRow, Chip, Paper, Collapse, Button, GlobalStyles, Slider, Alert
} from "@mui/material";
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import axios from "axios";

const SERVER_URL = import.meta.env.VITE_SERVER_URL;
const WS_TOKEN = import.meta.env.VITE_WS_TOKEN;
const WS_URL = `${SERVER_URL.replace("http", "ws")}/?token=${WS_TOKEN}`;

// ============ COLOR SYSTEM ============
const THEMES = {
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

const animations = (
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

// ============ Components ============

const HealthBar = ({ stats, theme }) => {
  const colors = THEMES[theme];
  const filteredStats = { ...stats };
  delete filteredStats.rerun;
  const total = Object.values(filteredStats).reduce((a, b) => a + b, 0);
  if (total === 0) return <Box sx={{ height: 4, bgcolor: "#334155", borderRadius: 1 }} />;
  return (
    <Box sx={{ display: "flex", height: 6, borderRadius: 1, overflow: "hidden", mt: 1, border: "1px solid #1e293b" }}>
      {Object.entries(filteredStats).map(([key, val]) => (
        val > 0 && <Box key={key} sx={{ width: `${(val / total) * 100}%`, bgcolor: colors[key] }} />
      ))}
    </Box>
  );
};

const SortIcon = ({ column, sortConfig }) => {
  if (sortConfig.key !== column) {
    return <span style={{ opacity: 0.3, marginLeft: '4px' }}>⬆️</span>;
  }
  return sortConfig.direction === 'asc' 
    ? <KeyboardArrowUpIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />
    : <KeyboardArrowDownIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />;
};

// ============ Main Component ============

export default function App() {
  // ========== State ==========
  const [isDarkMode, setIsDarkMode] = useState(true);
  const theme = isDarkMode ? "dark" : "light";
  const colors = THEMES[theme];

  const [workflows, setWorkflows] = useState([]);
  const [newlyAddedId, setNewlyAddedId] = useState(null);
  const [search, setSearch] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [hoveredWorkflow, setHoveredWorkflow] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [durationRange, setDurationRange] = useState([0, 10000]);
  const [expandedTest, setExpandedTest] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: 'duration', direction: 'desc' });
  const [groupByError, setGroupByError] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [wsError, setWsError] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [showDurationFilter, setShowDurationFilter] = useState(false);
  const [filterMinMax, setFilterMinMax] = useState({ min: 0, max: 10000 });

  // ========== Refs ==========
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef(null);
  const wsRef = useRef(null);
  const wsRetryRef = useRef(0);
  const wsTimeoutRef = useRef(null);

  // ========== Memoized Values (BEFORE they're used in effects) ==========

  const filteredWorkflows = workflows.filter((wf) => {
    const nameMatch = (wf.workflow_name || "").toLowerCase().includes(search.toLowerCase());
    const idMatch = (wf.workflow_id || "").toLowerCase().includes(search.toLowerCase());
    return nameMatch || idMatch;
  });

  const selected = workflows.find((wf) => wf.workflow_id === selectedWorkflow);

  // Calculate min/max duration from selected workflow tests (with status filter applied)
  const minMaxDuration = useMemo(() => {
    if (!selected?.tests || selected.tests.length === 0) {
      return { min: 0, max: 10000 };
    }

    let tests = [...selected.tests];

    // Apply status filter
    if (statusFilter) {
      if (statusFilter === 'rerun') {
        tests = tests.filter((t) => t.rerun);
      } else if (statusFilter === 'failed') {
        tests = tests.filter((t) => t.status === 'failed' || t.status === 'broken');
      } else {
        tests = tests.filter((t) => t.status === statusFilter);
      }
    }

    if (tests.length === 0) {
      return { min: 0, max: 10000 };
    }

    const durations = tests.map((t) => t.duration || 0);
    const min = Math.min(...durations);
    const max = Math.max(...durations);
    return { min, max };
  }, [selected, statusFilter]);

  // Initialize durationRange and filterMinMax when duration filter is opened or status filter changes
  useEffect(() => {
    if (showDurationFilter) {
      setFilterMinMax({ min: minMaxDuration.min, max: minMaxDuration.max });
      setDurationRange([minMaxDuration.min, minMaxDuration.max]);
    }
  }, [showDurationFilter, minMaxDuration]);

  const displayTests = useMemo(() => {
    if (!selected?.tests) return [];
    
    let tests = [...selected.tests];
    
    if (statusFilter) {
      if (statusFilter === 'rerun') {
        tests = tests.filter((t) => t.rerun);
      } else if (statusFilter === 'failed') {
        tests = tests.filter((t) => t.status === 'failed' || t.status === 'broken');
      } else {
        tests = tests.filter((t) => t.status === statusFilter);
      }
    }
    
    tests = tests.filter((t) => t.duration >= durationRange[0] && t.duration <= durationRange[1]);
    
    return tests.sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      
      if (sortConfig.key === 'duration') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }
      
      return sortConfig.direction === 'asc'
        ? String(aVal || "").localeCompare(String(bVal || ""))
        : String(bVal || "").localeCompare(String(aVal || ""));
    });
  }, [selected, statusFilter, sortConfig, durationRange]);

  const groupedDisplay = useMemo(() => {
    if (!groupByError) return null;
    
    return displayTests.reduce((acc, test) => {
      const key = test.status === 'passed' ? 'Passed' : (test.error || 'Unknown Error');
      if (!acc[key]) acc[key] = [];
      acc[key].push(test);
      return acc;
    }, {});
  }, [displayTests, groupByError]);

  const stats = useMemo(() => {
    if (!selected?.tests) return { failed: 0, broken: 0, passed: 0, skipped: 0, rerun: 0 };
    const result = { failed: 0, broken: 0, passed: 0, skipped: 0, rerun: 0 };
    selected.tests.forEach((test) => {
      if (result[test.status] !== undefined) result[test.status]++;
      if (test.rerun) result.rerun++;
    });
    return result;
  }, [selected]);

  // Clear statusFilter if it becomes 0
  useEffect(() => {
    if (statusFilter === 'failed' && (stats.failed + stats.broken) === 0) {
      setStatusFilter(null);
    } else if (statusFilter === 'passed' && stats.passed === 0) {
      setStatusFilter(null);
    } else if (statusFilter === 'skipped' && stats.skipped === 0) {
      setStatusFilter(null);
    } else if (statusFilter === 'rerun' && stats.rerun === 0) {
      setStatusFilter(null);
    }
  }, [stats, statusFilter]);

  // ========== Callbacks ==========

  const fetchWorkflowDetails = useCallback(async (workflowId, signal) => {
    try {
      const res = await axios.get(`${SERVER_URL}/api/workflows/${workflowId}`, {
        headers: { Authorization: WS_TOKEN },
        signal,
        timeout: 10000,
      });
      return res.data;
    } catch (err) {
      if (!axios.isCancel(err)) {
        console.error(`Failed to fetch workflow ${workflowId}:`, err);
      }
      return null;
    }
  }, []);

  const fetchWorkflows = useCallback(async () => {
    if (!isMountedRef.current || !abortControllerRef.current) return;

    try {
      const signal = abortControllerRef.current.signal;

      const res = await axios.get(`${SERVER_URL}/api/workflows`, {
        headers: { Authorization: WS_TOKEN },
        signal,
        timeout: 10000,
      });

      if (!isMountedRef.current) return;

      const detailed = await Promise.allSettled(
        res.data.map((wfData) => fetchWorkflowDetails(wfData.workflow_id, signal))
      );

      if (isMountedRef.current) {
        setWorkflows(
          detailed
            .map((result) => (result.status === "fulfilled" ? result.value : null))
            .filter(Boolean)
        );
        setFetchError(null);
      }
    } catch (err) {
      if (!axios.isCancel(err) && isMountedRef.current) {
        console.error("Fetch error:", err);
        setFetchError("Failed to fetch workflows");
      }
    }
  }, [fetchWorkflowDetails]);

  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  const getStats = useCallback((wf) => {
    const result = { failed: 0, broken: 0, passed: 0, skipped: 0, rerun: 0 };
    wf.tests?.forEach((test) => {
      if (result[test.status] !== undefined) result[test.status]++;
      if (test.rerun) result.rerun++;
    });
    return result;
  }, []);

  const formatErrorMessage = useCallback((msg) => {
    if (!msg) return "No error details available.";
    const lines = msg.split('\n').slice(0, 100);
    return lines.map((line, i) => {
      const tokens = line.split(/(\s+|[()[\]{}'"]|[:/\\.])/g);
      return (
        <div key={i} style={{ display: 'flex', gap: '12px', lineHeight: '1.5' }}>
          <span style={{ color: "#475569", userSelect: "none", minWidth: '25px', textAlign: 'right', fontSize: '0.7rem' }}>{i + 1}</span>
          <span style={{ color: "#cbd5e1" }}>
            {tokens.map((token, j) => {
              if (token.includes('/') || token.includes('\\') || token.endsWith('.js') || token.endsWith('.ts')) 
                return <span key={j} style={{ color: "#38bdf8" }}>{token}</span>;
              if (/^\d+$/.test(token)) 
                return <span key={j} style={{ color: "#a78bfa" }}>{token}</span>;
              if (/Error|Failed|Exception|Timeout/i.test(token)) 
                return <span key={j} style={{ color: "#fb7185", fontWeight: 'bold' }}>{token}</span>;
              if (/expected|received|actual/i.test(token)) 
                return <span key={j} style={{ color: "#4ade80" }}>{token}</span>;
              return <span key={j}>{token}</span>;
            })}
          </span>
        </div>
      );
    });
  }, []);

  const handleStatusFilterClick = useCallback((key) => {
    // Якщо фільтр має 0 значень, не дозволяємо його активувати
    if (key === 'failed' && (stats.failed + stats.broken) === 0) return;
    if (key === 'passed' && stats.passed === 0) return;
    if (key === 'skipped' && stats.skipped === 0) return;
    if (key === 'rerun' && stats.rerun === 0) return;

    // Toggle фільтр
    setStatusFilter(statusFilter === key ? null : key);
  }, [stats, statusFilter]);

  // ========== Effects ==========

  // Initialize refs
  useEffect(() => {
    isMountedRef.current = true;
    abortControllerRef.current = new AbortController();

    return () => {
      isMountedRef.current = false;
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // Fetch workflows on mount
  useEffect(() => {
    if (isMountedRef.current) {
      fetchWorkflows();
    }
  }, [fetchWorkflows]);

  // WebSocket connection
  useEffect(() => {
    if (!isMountedRef.current) return;

    const MAX_RETRIES = 5;
    const BASE_DELAY = 1000;

    const reconnect = () => {
      if (!isMountedRef.current || wsRetryRef.current >= MAX_RETRIES) {
        setWsError(`WebSocket failed after ${MAX_RETRIES} retries`);
        return;
      }

      const delay = BASE_DELAY * Math.pow(2, wsRetryRef.current);
      wsRetryRef.current++;
      setWsError(`Reconnecting in ${Math.round(delay / 1000)}s...`);

      wsTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current) connectWS();
      }, delay);
    };

    const connectWS = () => {
      if (!isMountedRef.current) return;
      if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;

      try {
        const socket = new WebSocket(WS_URL);
        wsRef.current = socket;

        socket.onopen = () => {
          if (isMountedRef.current) {
            setWsConnected(true);
            setWsError(null);
            wsRetryRef.current = 0;
          }
        };

        socket.onmessage = (event) => {
          if (!isMountedRef.current) return;
          try {
            const msg = JSON.parse(event.data);
            
            if (msg.newWorkflow) {
              setNewlyAddedId(msg.newWorkflow);
              const removeTimeout = setTimeout(() => {
                if (isMountedRef.current) setNewlyAddedId(null);
              }, 4000);

              const fetchTimeout = setTimeout(() => {
                if (isMountedRef.current && abortControllerRef.current) {
                  fetchWorkflowDetails(msg.newWorkflow, abortControllerRef.current.signal)
                    .then((workflowData) => {
                      if (isMountedRef.current && workflowData) {
                        setWorkflows((prev) => {
                          const filtered = prev.filter((w) => w.workflow_id !== workflowData.workflow_id);
                          return [workflowData, ...filtered];
                        });
                      }
                    })
                    .catch((err) => console.error("Failed to fetch workflow:", err));
                }
              }, 300);

              return () => {
                clearTimeout(removeTimeout);
                clearTimeout(fetchTimeout);
              };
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
          } catch (err) {
            console.error("Failed to parse WebSocket message:", err);
          }
        };

        socket.onerror = (err) => {
          if (isMountedRef.current) {
            console.error("WebSocket error:", err);
            setWsError("WebSocket connection error");
          }
        };

        socket.onclose = () => {
          if (isMountedRef.current) {
            wsRef.current = null;
            setWsConnected(false);
            reconnect();
          }
        };
      } catch (err) {
        if (isMountedRef.current) {
          console.error("Failed to connect WebSocket:", err);
          setWsError("Failed to connect to WebSocket");
          reconnect();
        }
      }
    };

    connectWS();

    return () => {
      if (wsRef.current) wsRef.current.close();
      if (wsTimeoutRef.current) clearTimeout(wsTimeoutRef.current);
    };
  }, [fetchWorkflowDetails]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+F for search
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        document.getElementById('search-input')?.focus();
        return;
      }

      // Arrow keys for navigation
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const currentIndex = filteredWorkflows.findIndex((w) => w.workflow_id === hoveredWorkflow);
        
        const newIndex = e.key === 'ArrowDown'
          ? currentIndex === -1 ? 0 : Math.min(currentIndex + 1, filteredWorkflows.length - 1)
          : Math.max(currentIndex - 1, 0);

        if (filteredWorkflows[newIndex]) {
          setHoveredWorkflow(filteredWorkflows[newIndex].workflow_id);
        }
        return;
      }

      // Enter or Space to select
      if ((e.key === 'Enter' || e.key === ' ') && hoveredWorkflow) {
        e.preventDefault();
        setSelectedWorkflow(hoveredWorkflow);
        setStatusFilter(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredWorkflows, hoveredWorkflow]);

  // ========== Components ==========

  const TestRow = ({ test }) => {
    const isExpanded = expandedTest === test.test_id;
    const isPassed = test.status === "passed";
    
    return (
      <Fragment>
        <TableRow
          onClick={() => !isPassed && setExpandedTest(isExpanded ? null : test.test_id)}
          sx={{
            cursor: isPassed ? "default" : "pointer",
            bgcolor: isExpanded ? "#1e293b40" : "transparent",
            "&:hover": { bgcolor: isPassed ? "transparent" : "#1e293b80" },
            "& td": { borderBottom: "1px solid #1f2937 !important", py: 1.5 }
          }}
        >
          <TableCell sx={{ overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography sx={{ color: "#f5f5f5", fontSize: "0.85rem", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {test.test_id}
              </Typography>
              {test.rerun && isPassed && (
                <Tooltip title="Flaky: Passed after rerun">
                  <WarningAmberIcon sx={{ fontSize: 16, color: "#f59e0b" }} />
                </Tooltip>
              )}
            </Box>
          </TableCell>
          <TableCell>
            <Tooltip title={test.error || ""} arrow>
              <Typography variant="body2" sx={{ color: "#64748b", fontSize: "0.75rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {test.error || ""}
              </Typography>
            </Tooltip>
          </TableCell>
          <TableCell align="center">
            {test.rerun && (
              <Chip 
                label="R" 
                size="small" 
                sx={{ height: 20, width: 20, fontSize: "0.6rem", bgcolor: isPassed ? "#10b981" : "#f43f5e", color: "#fff", "& .MuiChip-label": { px: 0 } }} 
              />
            )}
          </TableCell>
          <TableCell align="center">
            <Chip 
              label={test.status} 
              size="small" 
              sx={{ minWidth: 70, height: 22, fontSize: "0.65rem", fontWeight: 800, bgcolor: `${test.status === 'passed' ? '#10b981' : test.status === 'failed' ? '#f43f5e' : test.status === 'broken' ? '#f59e0b' : '#94a3b8'}15`, color: test.status === 'passed' ? '#10b981' : test.status === 'failed' ? '#f43f5e' : test.status === 'broken' ? '#f59e0b' : '#94a3b8', border: `1px solid ${test.status === 'passed' ? '#10b981' : test.status === 'failed' ? '#f43f5e' : test.status === 'broken' ? '#f59e0b' : '#94a3b8'}40` }} 
            />
          </TableCell>
          <TableCell align="right">
            <Typography sx={{ color: "#475569", fontSize: "0.75rem", fontFamily: "'JetBrains Mono', monospace" }}>
              {test.duration}ms
            </Typography>
          </TableCell>
        </TableRow>
        {!isPassed && (
          <TableRow>
            <TableCell colSpan={5} sx={{ p: 0, border: "none" }}>
              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                <Box sx={{ p: 2, mx: 2, mb: 2, bgcolor: "#020617", borderRadius: "8px", border: "1px solid #1e293b", fontFamily: "'JetBrains Mono', monospace", fontSize: "0.8rem", maxHeight: "400px", overflow: "auto" }}>
                  {formatErrorMessage(test.error)}
                </Box>
              </Collapse>
            </TableCell>
          </TableRow>
        )}
      </Fragment>
    );
  };

  // ========== Render ==========

  return (
    <Box sx={{ display: "flex", height: "100vh", bgcolor: "#0b0e14", color: "#e2e8f0", flexDirection: "column" }}>
      {animations}

      {(wsError || fetchError) && (
        <Alert severity={wsError ? "warning" : "error"} sx={{ m: 1, zIndex: 1000 }}>
          {wsError || fetchError}
        </Alert>
      )}

      <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
        {/* Sidebar */}
        <Drawer
          variant="permanent"
          sx={{ width: 340, flexShrink: 0, [`& .MuiDrawer-paper`]: { width: 340, boxSizing: "border-box", bgcolor: "#0f172a", borderRight: "1px solid #1e293b", color: "#e2e8f0" } }}
        >
          <Box sx={{ p: 3, pb: 2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 900, color: "#fff", display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: wsConnected ? "#10b981" : "#f43f5e" }} />
                Workflows
              </Typography>
              <Button 
                size="small" 
                onClick={() => setIsDarkMode(!isDarkMode)}
                sx={{ color: "#94a3b8", minWidth: 0, p: 1 }}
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
              sx={{ mt: 3, "& .MuiOutlinedInput-root": { bgcolor: "#0b0e14", borderRadius: "10px", "& fieldset": { borderColor: "#1e293b" } }, "& .MuiInputBase-input": { color: "#e2e8f0" } }}
            />
            <Typography variant="caption" sx={{ color: "#64748b", mt: 1.5, display: "block" }}>
              💡 Use ⬆️⬇️ arrows to navigate workflows, then press Enter or Space to select
            </Typography>
          </Box>
          <List sx={{ px: 2, overflowY: "auto" }}>
            {filteredWorkflows.map((wf) => {
              const wfStats = getStats(wf);
              const isSelected = wf.workflow_id === selectedWorkflow;
              const isHovered = wf.workflow_id === hoveredWorkflow;
              const isNew = wf.workflow_id === newlyAddedId;
              const isIdle = wf.idle;
              const isInProgress = !wf.completed && !isIdle;
              
              return (
                <ListItem
                  key={wf.workflow_id}
                  disablePadding
                  sx={{
                    mb: 1.5,
                    borderRadius: "12px",
                    bgcolor: isSelected ? "#1e293b" : isHovered ? "#2d3b52" : "transparent",
                    border: isSelected ? "1px solid #312e81" : isHovered ? "1px solid #4a5f7f" : "1px solid transparent",
                    animation: isNew ? "flash-new 3s ease-out, slide-in 0.5s ease-out" : "none",
                    transition: "background-color 0.3s, border-color 0.3s",
                  }}
                >
                  <ListItemButton
                    onClick={() => setSelectedWorkflow(wf.workflow_id)}
                    onMouseEnter={() => setHoveredWorkflow(wf.workflow_id)}
                    onMouseLeave={() => setHoveredWorkflow(null)}
                    sx={{ p: 2, flexDirection: "column", alignItems: "stretch" }}
                  >
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
                      <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: isSelected ? "#fff" : "#94a3b8" }}>
                        {wf.workflow_name || wf.workflow_id}
                      </Typography>
                      {isInProgress && !isIdle && (
                        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#f59e0b", animation: "pulse-orange 2s infinite" }} />
                      )}
                      {isIdle && (
                        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#f43f5e" }} />
                      )}
                    </Box>
                    <HealthBar stats={wfStats} theme={theme} />
                    <Typography sx={{ fontSize: "0.7rem", color: "#64748b", mt: 1, fontWeight: 600 }}>
                      {wfStats.failed + wfStats.broken} Failed • {wfStats.passed} Passed
                    </Typography>
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        </Drawer>

        {/* Main Content */}
        <Box component="main" sx={{ flexGrow: 1, display: "flex", flexDirection: "column", minWidth: 0, bgcolor: "#0b0e14" }}>
          <AppBar position="static" elevation={0} sx={{ bgcolor: "#0b0e14", borderBottom: "1px solid #1f2937" }}>
            <Toolbar sx={{ display: "flex", justifyContent: "center", position: "relative" }}>
              <Typography variant="h6" sx={{ fontWeight: 800, fontSize: "1.1rem", position: "absolute", left: 24 }}>
                {selected ? `${selected.workflow_name || "Workflow"} (${selected.workflow_id})` : "Select Report"}
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                {selected && (
                  <Button 
                    size="small" 
                    variant="outlined" 
                    onClick={() => setGroupByError(!groupByError)} 
                    sx={{ color: groupByError ? "#6366f1" : "#94a3b8", borderColor: groupByError ? "#6366f1" : "#1f2937", fontSize: '0.65rem', fontWeight: 800 }}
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
                {/* Stats Cards */}
                <Box sx={{ display: "flex", gap: 1, mb: 3, width: "100%", justifyContent: "center" }}>
                  {[
                    { key: 'failed', label: 'Failed', value: stats.failed + stats.broken, color: "#f43f5e" },
                    { key: 'passed', label: 'Passed', value: stats.passed, color: "#10b981" },
                    { key: 'skipped', label: 'Skipped', value: stats.skipped, color: "#94a3b8" },
                    { key: 'rerun', label: 'Rerun', value: stats.rerun, color: "#6366f1" },
                  ].map((item) => {
                    const isDisabled = item.value === 0;
                    return (
                      <Paper 
                        key={item.key} 
                        elevation={0} 
                        onClick={() => !isDisabled && handleStatusFilterClick(item.key)}
                        sx={{ 
                          width: 90, 
                          p: "8px 4px", 
                          bgcolor: statusFilter === item.key && !isDisabled ? "#1e293b" : "#111827", 
                          border: statusFilter === item.key && !isDisabled ? `1px solid ${item.color}` : "1px solid #1f2937", 
                          borderRadius: "8px", 
                          cursor: isDisabled ? "not-allowed" : "pointer", 
                          display: "flex", 
                          flexDirection: "column", 
                          alignItems: "center", 
                          transition: "all 0.2s ease-in-out",
                          opacity: isDisabled ? 0.5 : 1,
                          "&:hover": isDisabled ? {} : { borderColor: item.color, bgcolor: "#1e293b" } 
                        }}
                      >
                        <Typography sx={{ color: "#64748b", fontSize: "0.55rem", fontWeight: 800 }}>
                          {item.label}
                        </Typography>
                        <Typography variant="h6" sx={{ color: item.color, fontWeight: 900, fontSize: "1.1rem" }}>
                          {item.value}
                        </Typography>
                      </Paper>
                    );
                  })}
                </Box>

                {/* Duration Filter Button */}
                {!showDurationFilter && (
                  <Box sx={{ display: "flex", gap: 1, mb: 3, width: "100%", justifyContent: "center" }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setShowDurationFilter(true)}
                      sx={{ color: "#94a3b8", borderColor: "#1f2937", fontSize: '0.65rem', fontWeight: 800 }}
                    >
                      Duration Filter
                    </Button>
                  </Box>
                )}

                {/* Duration Filter Slider - Collapsible */}
                {showDurationFilter && (
                  <Box 
                    sx={{ 
                      display: "flex", 
                      flexDirection: "column",
                      gap: 2, 
                      mb: 3, 
                      width: 382,
                      margin: "0 auto 24px",
                      padding: "16px",
                      bgcolor: "#111827",
                      borderRadius: "8px",
                      border: "1px solid #1f2937",
                      animation: "slide-down 0.3s ease-out"
                    }}
                  >
                    <Typography sx={{ fontSize: "0.65rem", fontWeight: 800, color: "#64748b", textAlign: "center" }}>
                      Duration
                    </Typography>
                    
                    <Slider
                      value={durationRange}
                      onChange={(e, newValue) => setDurationRange(newValue)}
                      min={filterMinMax.min}
                      max={filterMinMax.max}
                      step={Math.max(1, Math.floor((filterMinMax.max - filterMinMax.min) / 100))}
                      valueLabelDisplay="off"
                      sx={{
                        color: "#6366f1",
                        "& .MuiSlider-thumb": { bgcolor: "#6366f1" },
                        "& .MuiSlider-track": { bgcolor: "#6366f1" },
                        "& .MuiSlider-rail": { bgcolor: "#334155" },
                      }}
                    />
                    
                    <Typography sx={{ fontSize: "0.65rem", color: "#64748b", textAlign: "center" }}>
                      {durationRange[0]}ms - {durationRange[1]}ms
                    </Typography>

                    <Button
                      size="small"
                      variant="text"
                      onClick={() => setShowDurationFilter(false)}
                      sx={{ color: "#94a3b8", fontSize: '0.65rem', fontWeight: 800 }}
                    >
                      Hide Filter
                    </Button>
                  </Box>
                )}

                {/* Tests Table */}
                <Paper elevation={0} sx={{ borderRadius: "16px", overflow: "hidden", bgcolor: "#0b0e14", border: "1px solid #1f2937" }}>
                  <Table size="small" sx={{ tableLayout: "fixed" }} stickyHeader>
                    <TableHead>
                      <TableRow sx={{ "& th": { bgcolor: "#1f2937", borderBottom: "none", color: "#94a3b8", fontWeight: 800, fontSize: "0.75rem", cursor: 'pointer' } }}>
                        <TableCell sx={{ width: "30%" }} onClick={() => handleSort('test_id')}>
                          TEST CASE <SortIcon column="test_id" sortConfig={sortConfig} />
                        </TableCell>
                        <TableCell sx={{ width: "35%" }}>ERROR TRACE</TableCell>
                        <TableCell align="center" sx={{ width: "8%" }}>R</TableCell>
                        <TableCell align="center" sx={{ width: "12%" }} onClick={() => handleSort('status')}>
                          STATUS <SortIcon column="status" sortConfig={sortConfig} />
                        </TableCell>
                        <TableCell align="right" sx={{ width: "15%" }} onClick={() => handleSort('duration')}>
                          DURATION <SortIcon column="duration" sortConfig={sortConfig} />
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {groupByError ? (
                        Object.entries(groupedDisplay).map(([errorGroup, tests]) => (
                          <Fragment key={errorGroup}>
                            <TableRow sx={{ bgcolor: "#1e293b40" }}>
                              <TableCell colSpan={5} sx={{ py: 1, px: 2, borderBottom: "1px solid #334155" }}>
                                <Typography sx={{ color: errorGroup === 'Passed' ? "#10b981" : "#fb7185", fontSize: "0.7rem", fontWeight: 800 }}>
                                  {errorGroup === 'Passed' ? "✓ PASSED TESTS" : `✕ ${errorGroup.substring(0, 100)}...`} ({tests.length})
                                </Typography>
                              </TableCell>
                            </TableRow>
                            {tests.map(test => <TestRow key={test.test_id} test={test} />)}
                          </Fragment>
                        ))
                      ) : (
                        displayTests.map((test) => <TestRow key={test.test_id} test={test} />)
                      )}
                    </TableBody>
                  </Table>
                </Paper>
              </Box>
            ) : (
              <Box sx={{ height: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: 0.5 }}>
                <Box sx={{ width: 48, height: 48, border: "2px dashed #334155", borderRadius: "12px", mb: 2 }} />
                <Typography variant="body1">Select a workflow from the left pane</Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}