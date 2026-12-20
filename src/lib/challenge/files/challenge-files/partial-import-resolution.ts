/**
 * Resolution required when a challenge file contains unreadable fields.
 * `import-valid` accepts the recovered content; `abort` rejects the import.
 */

type PartialImportResolution = 'import-valid' | 'abort';
export type { PartialImportResolution as default };
