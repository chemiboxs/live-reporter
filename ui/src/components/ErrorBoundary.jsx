import { Component } from "react";
import { Box, Typography, Button } from "@mui/material";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100vh",
            bgcolor: "#0b0e14",
            color: "#e2e8f0",
            gap: 2,
            p: 4,
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            Something went wrong
          </Typography>
          <Typography variant="body2" sx={{ color: "#94a3b8", maxWidth: 500, textAlign: "center" }}>
            {this.state.error?.message || "An unexpected error occurred"}
          </Typography>
          <Button variant="outlined" onClick={this.handleReset} sx={{ mt: 2 }}>
            Try again
          </Button>
        </Box>
      );
    }

    return this.props.children;
  }
}
