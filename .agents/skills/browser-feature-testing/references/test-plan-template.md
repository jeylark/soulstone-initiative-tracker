# Browser test plan

Copy this into the conversation or a scratch file and fill it in before testing. Delete rows that do not
apply and say why.

## Feature

- Feature under test:
- Base URL and entry paths:
- Preconditions (data, sign-in, theme mechanism, local storage keys):

## User actions

1.
2.
3.

Expected outcome the user can see:

## Viewport expectations

| Profile          | Size     | Touch | Must hold |
| ---------------- | -------- | ----- | --------- |
| desktop          | 1280×800 | no    |           |
| tablet           | 768×1024 | yes   |           |
| mobile           | 390×844  | yes   |           |
| mobile-small     | 360×640  | yes   |           |
| mobile-landscape | 844×390  | yes   |           |

## Condition expectations

| Condition          | Applies when                     | Must hold                                              |
| ------------------ | -------------------------------- | ------------------------------------------------------ |
| keyboard-resize    | The feature has a text field     | The focused field and its action stay visible.         |
| keyboard-visual    | The feature has a text field     | The focused field and its action stay visible.         |
| landscape-keyboard | The feature has a text field     | The focused field stays visible with little room left. |
| urlbar-toggle      | The page scrolls                 | Content does not jump when the visible height changes. |
| bottom-overlay     | The page has controls at its end | The last control can be reached above a bottom bar.    |
| safe area          | The page draws under system bars | Content stays clear of notches and the home indicator. |

## Keyboard and focus

- Tab order matches the visual order:
- Every stop has a visible indicator:
- No stop sits under a fixed or sticky bar:
- Dialogs trap and restore focus:

## Color schemes

- Light:
- Dark:
- Mechanism used to switch:

## Evidence

| Profile | Condition | Scheme | Result | Evidence (screenshot, report entry, notes) |
| ------- | --------- | ------ | ------ | ------------------------------------------ |
|         |           |        |        |                                            |

## Skipped and residual risk

- Skipped viewports, conditions, or engines, with reasons:
- Real-device behavior not covered:
- Findings accepted as false positives, with reasons:
