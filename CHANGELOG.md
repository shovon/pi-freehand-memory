# Changelog

## [0.1.0] - 2026-12-26

### Added
- Initial release of `pi-freehand-memory` for Pi `>= 1.5.2`.
- Model-editable sidecar `transcript.json` materialized from `SessionManager.buildSessionProjection()` with atomic writes and `transcript.last_good.json` rollback.
- Strict cross-provider validation and diff engine emitting native Pi `ContextEditEntry` drafts at `turn_end`.
- Compact `image_ref` placeholders for lossless image round-tripping and automatic `thinking` block protection.
- Per-turn `[freehand]` resource meter appended to the turn's final tool result without busting provider prompt caches.
- Static `freehand` system prompt section via `before_agent_start`.
- Compaction interception (`session_before_compact`) with `strict` and `fallback` overflow policies.
- `/freehand` commands (`status`, `path`, `sync`, `diff`, `undo`), CLI flags (`--freehand-overflow`, `--freehand-off`), and footer status integration.
