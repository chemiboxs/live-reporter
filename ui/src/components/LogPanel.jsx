import { useState, useRef, useEffect } from "react";
import { Box, Typography } from "@mui/material";

const LEVEL_COLORS = {
  error: "#f43f5e",
  warn: "#f59e0b",
  info: "#38bdf8",
};

export default function LogPanel({ logs, onClear }) {
  const [open, setOpen] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [logs, open]);

  return (
    <Box sx={{ position: "fixed", bottom: 0, right: 0, zIndex: 9999, display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
      {!open && (
        <Box
          onClick={() => setOpen(true)}
          sx={{ m: 1, px: 1.5, py: 0.75, bgcolor: "#1e293b", color: "#94a3b8", borderRadius: "10px", cursor: "pointer", fontSize: "0.7rem", fontWeight: 800, fontFamily: "monospace", "&:hover": { bgcolor: "#334155" } }}
        >
          &gt;_ logs
        </Box>
      )}
      {open && (
        <Box sx={{ width: 600, height: 300, bgcolor: "#0f172a", border: "1px solid #1e293b", borderRadius: "12px 0 0 0", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, py: 1, borderBottom: "1px solid #1e293b", bgcolor: "#1e293b" }}>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 800, color: "#94a3b8", fontFamily: "monospace" }}>
              &gt;_ logs ({logs.length})
            </Typography>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Typography
                onClick={onClear}
                sx={{ fontSize: "0.65rem", color: "#64748b", cursor: "pointer", "&:hover": { color: "#94a3b8" }, fontFamily: "monospace" }}
              >
                clear
              </Typography>
              <Typography
                onClick={() => setOpen(false)}
                sx={{ fontSize: "0.65rem", color: "#64748b", cursor: "pointer", "&:hover": { color: "#94a3b8" }, fontFamily: "monospace" }}
              >
                close
              </Typography>
            </Box>
          </Box>
          <Box ref={listRef} sx={{ flex: 1, overflow: "auto", p: 1, fontFamily: "monospace", fontSize: "0.7rem", lineHeight: 1.6 }}>
            {logs.length === 0 && (
              <Typography sx={{ color: "#475569", fontStyle: "italic", textAlign: "center", mt: 4, fontFamily: "monospace", fontSize: "0.7rem" }}>No logs yet</Typography>
            )}
            {logs.map((log, i) => (
              <Box key={i} sx={{ display: "flex", gap: 1, py: 0.25, alignItems: "flex-start" }}>
                <Box sx={{ color: "#475569", whiteSpace: "nowrap", flexShrink: 0, width: 20, textAlign: "right" }}>{i + 1}</Box>
                <Box sx={{ color: LEVEL_COLORS[log.level] || "#94a3b8", flexShrink: 0, fontSize: "0.6rem", fontWeight: 800, textTransform: "uppercase", width: 36, mt: 0.15 }}>{log.level}</Box>
                <Box sx={{ color: "#64748b", flexShrink: 0 }}>{log.ts || ""}</Box>
                <Box sx={{ color: "#e2e8f0", wordBreak: "break-all", minWidth: 0 }}>{log.text}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
