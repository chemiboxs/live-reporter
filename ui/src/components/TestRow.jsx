import { Fragment } from "react";
import Tooltip from "@mui/material/Tooltip";
import { Typography, TableRow, TableCell, Collapse, Box, Chip } from "@mui/material";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { STATUS_COLORS } from "../theme";

function formatErrorMessage(msg, colors) {
  if (!msg) return "No error details available.";
  const lines = msg.split("\n").slice(0, 100);
  return lines.map((line, i) => {
    const tokens = line.split(/(\s+|[()[\]{}'"]|[:/\\.])/g);
    return (
      <div key={i} style={{ display: "flex", gap: "12px", lineHeight: "1.5" }}>
        <span style={{ color: colors.textMuted, userSelect: "none", minWidth: "25px", textAlign: "right", fontSize: "0.7rem" }}>{i + 1}</span>
        <span style={{ color: colors.errorTraceText }}>
          {tokens.map((token, j) => {
            if (token.includes("/") || token.includes("\\") || token.endsWith(".js") || token.endsWith(".ts"))
              return <span key={j} style={{ color: colors.filePathColor }}>{token}</span>;
            if (/^\d+$/.test(token))
              return <span key={j} style={{ color: colors.numberColor }}>{token}</span>;
            if (/Error|Failed|Exception|Timeout/i.test(token))
              return <span key={j} style={{ color: colors.errorKeywordColor, fontWeight: "bold" }}>{token}</span>;
            if (/expected|received|actual/i.test(token))
              return <span key={j} style={{ color: colors.expectedColor }}>{token}</span>;
            return <span key={j}>{token}</span>;
          })}
        </span>
      </div>
    );
  });
}

function statusChipSx(status) {
  const color = STATUS_COLORS[status] || STATUS_COLORS.skipped;
  return {
    minWidth: 70,
    height: 22,
    fontSize: "0.65rem",
    fontWeight: 800,
    bgcolor: `${color}15`,
    color,
    border: `1px solid ${color}40`,
  };
}

export default function TestRow({ test, expandedTest, setExpandedTest, colors }) {
  const isExpanded = expandedTest === test.test_id;
  const isPassed = test.status === "passed";

  return (
    <Fragment>
      <TableRow
        onClick={() => !isPassed && setExpandedTest(isExpanded ? null : test.test_id)}
        sx={{
          cursor: isPassed ? "default" : "pointer",
          bgcolor: isExpanded ? colors.tableRowExpanded : "transparent",
          "&:hover": { bgcolor: isPassed ? "transparent" : colors.tableRowHover },
          "& td": { borderBottom: `1px solid ${colors.borderLight} !important`, py: 1.5 }
        }}
      >
        <TableCell sx={{ overflow: "hidden" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: colors.testIdText, fontSize: "0.85rem", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {test.test_id}
            </Typography>
            {test.rerun && isPassed && (
              <Tooltip title="Flaky: Passed after rerun">
                <WarningAmberIcon sx={{ fontSize: 16, color: STATUS_COLORS.warning }} />
              </Tooltip>
            )}
          </Box>
        </TableCell>
        <TableCell>
          <Tooltip title={test.error || ""} arrow>
            <Typography variant="body2" sx={{ color: colors.textMuted, fontSize: "0.75rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {test.error || ""}
            </Typography>
          </Tooltip>
        </TableCell>
        <TableCell align="center">
          {test.rerun && (
            <Chip
              label="R"
              size="small"
              sx={{ height: 20, width: 20, fontSize: "0.6rem", bgcolor: isPassed ? STATUS_COLORS.passed : STATUS_COLORS.failed, color: "#fff", "& .MuiChip-label": { px: 0 } }}
            />
          )}
        </TableCell>
        <TableCell align="center">
          <Chip label={test.status} size="small" sx={statusChipSx(test.status)} />
        </TableCell>
        <TableCell align="right">
          <Typography sx={{ color: colors.durationText, fontSize: "0.75rem", fontFamily: "'JetBrains Mono', monospace" }}>
            {test.duration}ms
          </Typography>
        </TableCell>
      </TableRow>
      {!isPassed && (
        <TableRow>
          <TableCell colSpan={5} sx={{ p: 0, border: "none" }}>
            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
              <Box sx={{ p: 2, mx: 2, mb: 2, bgcolor: colors.errorTraceBg, borderRadius: "8px", border: `1px solid ${colors.errorTraceBorder}`, fontFamily: "'JetBrains Mono', monospace", fontSize: "0.8rem", maxHeight: "400px", overflow: "auto" }}>
                {isExpanded && formatErrorMessage(test.error, colors)}
              </Box>
            </Collapse>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}
