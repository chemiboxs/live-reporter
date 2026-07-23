import { useState, useEffect, useMemo } from "react";
import { Box, Typography, Slider, Button } from "@mui/material";
import { filterTestsByStatus } from "../theme";

export default function DurationFilter({ tests, statusFilter, colors, onClose, onDurationChange }) {
  const filtered = useMemo(() => filterTestsByStatus(tests, statusFilter), [tests, statusFilter]);

  const boundaries = useMemo(() => {
    const durations = filtered.map((t) => t.duration || 0);
    return {
      min: durations.length ? Math.min(...durations) : 0,
      max: durations.length ? Math.max(...durations) : 10000,
    };
  }, [filtered]);

  const [durationRange, setDurationRange] = useState(() => [boundaries.min, boundaries.max]);

  useEffect(() => {
    onDurationChange?.(durationRange);
  }, [durationRange, onDurationChange]);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        mb: 3,
        width: 382,
        margin: "0 auto 24px",
        padding: "16px",
        bgcolor: colors.surfaceBg,
        borderRadius: "8px",
        border: `1px solid ${colors.borderLight}`,
        animation: "slide-down 0.3s ease-out"
      }}
    >
      <Typography sx={{ fontSize: "0.65rem", fontWeight: 800, color: colors.textMuted, textAlign: "center" }}>
        Duration
      </Typography>

      <Slider
        value={durationRange}
        onChange={(e, newValue) => setDurationRange(newValue)}
        min={boundaries.min}
        max={boundaries.max}
        step={Math.max(1, Math.floor((boundaries.max - boundaries.min) / 100))}
        valueLabelDisplay="off"
        sx={{
          color: "#6366f1",
          "& .MuiSlider-thumb": { bgcolor: "#6366f1" },
          "& .MuiSlider-track": { bgcolor: "#6366f1" },
          "& .MuiSlider-rail": { bgcolor: colors.sliderRail },
        }}
      />

      <Typography sx={{ fontSize: "0.65rem", color: colors.textMuted, textAlign: "center" }}>
        {durationRange[0]}ms - {durationRange[1]}ms
      </Typography>

      <Button
        size="small"
        variant="text"
        onClick={onClose}
        sx={{ color: colors.textSecondary, fontSize: "0.65rem", fontWeight: 800 }}
      >
        Hide Filter
      </Button>
    </Box>
  );
}
