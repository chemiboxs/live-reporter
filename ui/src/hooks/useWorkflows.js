import { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";

export default function useWorkflows(serverUrl, wsToken) {
  const [workflows, setWorkflows] = useState([]);
  const [fetchError, setFetchError] = useState(null);
  const mountedRef = useRef(true);
  const abortRef = useRef(null);

  const fetchWorkflowDetails = useCallback(async (workflowId, signal) => {
    try {
      const res = await axios.get(`${serverUrl}/api/workflows/${workflowId}`, {
        headers: { Authorization: wsToken },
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
  }, [serverUrl, wsToken]);

  const refetch = useCallback(async () => {
    if (!mountedRef.current || !abortRef.current) return;

    try {
      const signal = abortRef.current.signal;

      const res = await axios.get(`${serverUrl}/api/workflows`, {
        headers: { Authorization: wsToken },
        signal,
        timeout: 10000,
      });

      if (!mountedRef.current) return;

      const detailed = await Promise.allSettled(
        res.data.map((wfData) => fetchWorkflowDetails(wfData.workflow_id, signal))
      );

      if (mountedRef.current) {
        setWorkflows(
          detailed
            .map((result) => (result.status === "fulfilled" ? result.value : null))
            .filter(Boolean)
        );
        setFetchError(null);
      }
    } catch (err) {
      if (!axios.isCancel(err) && mountedRef.current) {
        console.error("Fetch error:", err);
        setFetchError("Failed to fetch workflows");
      }
    }
  }, [serverUrl, wsToken, fetchWorkflowDetails]);

  useEffect(() => {
    mountedRef.current = true;
    abortRef.current = new AbortController();
    refetch();

    return () => {
      mountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [refetch]);

  return { workflows, setWorkflows, fetchError, fetchWorkflowDetails, refetch };
}
