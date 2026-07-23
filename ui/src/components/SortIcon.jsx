import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

export default function SortIcon({ column, sortConfig }) {
  if (sortConfig.key !== column) {
    return <UnfoldMoreIcon sx={{ fontSize: 16, opacity: 0.3, ml: 0.5 }} />;
  }
  return sortConfig.direction === "asc"
    ? <KeyboardArrowUpIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />
    : <KeyboardArrowDownIcon sx={{ fontSize: 16, color: "#6366f1", ml: 0.5 }} />;
}
