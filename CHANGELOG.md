# Changelog

## 1.2.0

### Added

- Show temporary, read-only Chat summaries of authorized folder listings and individual items in English and Simplified Chinese. Open WebDAV files on the same binding to review previews and saves.
- Preview a selected version of a file in WebDAV files or Files → Locations. The preview grants no save handle, Chat access or scheduled download.
- Save a verified copy between locations with separate permissions for the source and destination.

### Improved

- Explain per-folder HTTPS connections, manual access checks and recovery in Chat and the Files view.
- Show distinct guidance for empty and failed refreshes in the recent-files widget in English and Simplified Chinese.
- Localize WebDAV statuses, item types and cached snapshot indicators in the Files view and recent-files widget.
- Distinguish offline folders from empty and partial listings. Improve English and Simplified Chinese recovery guidance and narrow layouts.

### Upgrade

- This development build requires Aides 0.8.3 with chatSummary v1. It includes the unreleased 1.1.0 changes and adds no grants or data migration.
- Review existing bindings after upgrading. Enable selected-file previews only where needed and review scheduled refreshes separately. WebDAV 1.0.0 remains compatible with Aides 0.8.0.

## 1.0.0

### Added

- Add scoped WebDAV capability discovery, single-level browsing and item inspection with explicit Chat grants. No database migration.
- Add host-mediated upload, download, SHA-256 checks, temporary preview and new-file save without granting Chat file access.
- Separate new uploads from approved strong-ETag replacements. Add same-root folder creation, file copy, rename and move without overwriting destinations.
- Add English and Simplified Chinese native files view, staged preview and save, conflict guidance and an eight-entry widget backed by separately authorized refresh.
