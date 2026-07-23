import { Box } from "@mui/material";
import { THEMES } from "../theme";

export default function HealthBar({ stats, theme }) {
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
}
