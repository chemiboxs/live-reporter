import { Box, Paper, Typography } from "@mui/material";

const CARD_DEFS = [
  { key: "failed", label: "Failed", color: "#f43f5e" },
  { key: "passed", label: "Passed", color: "#10b981" },
  { key: "skipped", label: "Skipped", color: "#94a3b8" },
  { key: "rerun", label: "Rerun", color: "#6366f1" },
];

export default function StatsCards({ stats, statusFilter, colors, onFilterClick }) {
  return (
    <Box sx={{ display: "flex", gap: 1, mb: 3, width: "100%", justifyContent: "center" }}>
      {CARD_DEFS.map((item) => {
        const value = item.key === "failed" ? stats.failed + stats.broken : stats[item.key];
        const isDisabled = value === 0;
        return (
          <Paper
            key={item.key}
            elevation={0}
            onClick={() => !isDisabled && onFilterClick(item.key)}
            sx={{
              width: 90,
              p: "8px 4px",
              bgcolor: statusFilter === item.key && !isDisabled ? colors.selectedBg : colors.surfaceBg,
              border: statusFilter === item.key && !isDisabled ? `1px solid ${item.color}` : `1px solid ${colors.borderLight}`,
              borderRadius: "8px",
              cursor: isDisabled ? "not-allowed" : "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              transition: "all 0.2s ease-in-out",
              opacity: isDisabled ? 0.5 : 1,
              "&:hover": isDisabled ? {} : { borderColor: item.color, bgcolor: colors.selectedBg }
            }}
          >
            <Typography sx={{ color: colors.textMuted, fontSize: "0.55rem", fontWeight: 800 }}>
              {item.label}
            </Typography>
            <Typography variant="h6" sx={{ color: item.color, fontWeight: 900, fontSize: "1.1rem" }}>
              {value}
            </Typography>
          </Paper>
        );
      })}
    </Box>
  );
}
