import { memo } from "react";
import { Box, ListItem, ListItemButton, Typography } from "@mui/material";
import HealthBar from "./HealthBar";
import { STATUS_COLORS } from "../theme";

const WorkflowListItem = memo(function WorkflowListItem({
  wf,
  wfStats,
  isSelected,
  isHovered,
  isNew,
  colors,
  theme,
  onSelect,
  onHover,
  onLeave,
}) {
  const isIdle = wf.idle;
  const isInProgress = !wf.completed && !isIdle;

  return (
    <ListItem
      disablePadding
      sx={{
        mb: 1.5,
        borderRadius: "12px",
        bgcolor: isSelected ? colors.selectedBg : isHovered ? colors.hoverBg : "transparent",
        border: isSelected ? `1px solid ${colors.borderSelected}` : isHovered ? `1px solid ${colors.borderHover}` : "1px solid transparent",
        animation: isNew ? "flash-new 3s ease-out, slide-in 0.5s ease-out" : "none",
        transition: "background-color 0.3s, border-color 0.3s",
      }}
    >
      <ListItemButton
        onClick={() => onSelect(wf.workflow_id)}
        onMouseEnter={() => onHover(wf.workflow_id)}
        onMouseLeave={onLeave}
        sx={{ p: 2, flexDirection: "column", alignItems: "stretch" }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
          <Typography sx={{ fontSize: "0.85rem", fontWeight: 700, color: isSelected ? colors.textWhite : colors.textSecondary }}>
            {wf.workflow_name || wf.workflow_id}
          </Typography>
          {isInProgress && (
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: STATUS_COLORS.inProgress, animation: "pulse-orange 2s infinite" }} />
          )}
          {isIdle && (
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: STATUS_COLORS.idle }} />
          )}
        </Box>
        <HealthBar stats={wfStats} theme={theme} />
        <Typography sx={{ fontSize: "0.7rem", color: colors.textMuted, mt: 1, fontWeight: 600 }}>
          {wfStats.failed + wfStats.broken} Failed &bull; {wfStats.passed} Passed
        </Typography>
      </ListItemButton>
    </ListItem>
  );
});

export default WorkflowListItem;
