import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

export default function SortIcon({ column, sortConfig }) {
  if (sortConfig.key !== column) {
    return <span style={{ opacity: 0.3, marginLeft: "4px" }}>⬆️</span>;
  }
  return sortConfig.direction === "asc"
    ? <KeyboardArrowUpIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />
    : <KeyboardArrowDownIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />;
}
