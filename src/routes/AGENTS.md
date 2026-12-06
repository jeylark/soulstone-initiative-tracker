# Routes

Follow [route ownership guidance](../../docs/architecture.md#ownership) and the relevant [Architecture and Code Organization Lessons](../../docs/implementation-lessons.md#architecture-and-code-organization-lessons) and [Testing and Verification Lessons](../../docs/implementation-lessons.md#testing-and-verification-lessons).

- Before moving route-owned controls into shared UI, trace the page's state, validation, save handlers, and teardown behavior so their lifecycle is preserved.
- For tests of URL-persisted route state, mock `goto` so it updates `page.url`; assert the resulting URL and navigation options across successive state changes.
- When navigation is asynchronous, keep the visible destination responsive after prerequisites succeed. Test pending and rejected navigation so failures do not leave the UI in an inconsistent state.
