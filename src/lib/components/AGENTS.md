# Shared UI Components

Apply the relevant [UI Layout Lessons](../../../docs/implementation-lessons.md#ui-layout-lessons) and [Accessibility and Interaction Lessons](../../../docs/implementation-lessons.md#accessibility-and-interaction-lessons) when changing reusable components.

- Keep component-private classes and styles in their owning component. Put shared class rules in the stylesheet that owns those names; expose caller-owned styling through explicit class props or CSS custom properties, and avoid `:global()`.
- Keep custom controls directly inside `FormGroup`. Customize its layout through variables on an owning ancestor instead of replacing its grid.
- When a `Card` has a visible heading around a fieldset, retain the accessible legend but hide it visually to avoid duplicate titles. Avoid adding a duplicate named region around a `Card`.
