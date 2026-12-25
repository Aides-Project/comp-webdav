# Changelog

## 1.1.0 · Unreleased

- Explain per-folder HTTPS connections, manual access checks and recovery in Chat and the Files view. Give the recent-files widget its own empty and error guidance in English and Simplified Chinese.
- Localize WebDAV statuses, item types and cached snapshot flags in the files View and recent changes Widget.
- Require Aides 0.8.1. Review existing bindings after upgrading. WebDAV 1.0.0 remains compatible with Aides 0.8.0.
- Preview a selected, versioned file from WebDAV files or Files → Locations. No save handle, Chat access or scheduled download is granted.
- Use separately authorized source and destination operations to save a verified copy between locations.
- Distinguish offline folders from empty and partial listings. Update English and Simplified Chinese recovery guidance and narrow layouts.

## 1.0.0

- Add scoped WebDAV capability discovery, single-level browsing and item inspection with explicit Chat grants. No database migration.
- Add host-mediated upload, download, SHA-256 checks, temporary preview and new-file save without granting Chat file access.
- Separate new uploads from approved strong-ETag replacements. Add same-root folder creation, file copy, rename and move without overwriting destinations.
- Add English and Simplified Chinese native files view, staged preview and save, conflict guidance and an eight-entry widget backed by separately authorized refresh.
