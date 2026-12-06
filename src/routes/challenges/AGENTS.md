# Challenge Pages

Follow the [challenge flow](../../../docs/architecture.md#challenge-flow) and the relevant [Architecture and Code Organization Lessons](../../../docs/implementation-lessons.md#architecture-and-code-organization-lessons) and [Testing and Verification Lessons](../../../docs/implementation-lessons.md#testing-and-verification-lessons).

- Before moving route-specific content into shared UI, trace the page's state, validation, save handlers, and teardown so their lifecycle is preserved.
- For tests of URL-persisted route state, mock `goto` so it updates `page.url`; assert the resulting URL and navigation options across successive state changes.
- When navigation is asynchronous, test pending and rejected navigation and ensure the visible destination and focus remain usable after prerequisites succeed.
