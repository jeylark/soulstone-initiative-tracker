# Live Viewer Pages

Follow the [route ownership guidance](../../../docs/architecture.md#ownership) and [server flow](../../../docs/architecture.md#server-flow).

- In session-join flows, navigate only after the join request succeeds; keep failed requests on the entry page with actionable feedback.
- Keep the pending state visible and prevent duplicate submissions while the join request is in progress. Cover success, failure, and pending states in the route tests.
