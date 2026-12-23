# WebDAV for Aides

Use a WebDAV or Nextcloud folder over HTTPS. WebDAV 1.1.0 requires Aides 0.8.1 or later with matching host v1 support. Install in production only via the signed official catalog. Development ZIPs belong in isolated debug workspaces.

## Connect a folder

1. Enable the installation in an Area. Register a separate WebDAV connection for each remote root. Choose distinct display names in Settings → Accounts. The workspace host keeps the app password. Enter the full HTTPS endpoint, including its port and encoded root, for example `https://dav.example:8443/remote.php/dav/files/test/Work%20Space/`. Use a username without a colon and a dedicated app password. Never paste secrets into Chat or a path. The manifest origin is a reserved placeholder. Only the host uses the registered endpoint.
2. Keep private networking off for public servers. Authorize it explicitly for a trusted LAN root. A valid TLS certificate is required. The WebDAV connector refuses redirects, credentials in URLs and paths outside the registered root. Grant only the selected account, the resource `dav` and needed operations in each Area.
3. Allow `dav.list` for directory metadata. To ask Chat about files, also allow `dav.agent` and the chosen `dav.local` or `dav.cloud` destination. Select the connection and Skill explicitly. Cloud use needs separate approval. Remote file names and metadata can be sensitive. File bytes are excluded from Chat.
4. Ask “Which files in Reports changed yesterday?” Use original relative paths like `报告/图 100%.txt` inside the component. An empty folder path means the registered root. Do not enter a URL or encode segments. Ambiguous percent escapes, dot segments and leading or trailing slashes are rejected.

If two roots have the same name, check the connection and selected root in Files → Locations before working. The same username on two servers cannot authorize access to either root by itself. A paused or expired connection needs attention in Accounts. Resume it or reconnect to the intended root, then review the Area binding again. Never switch to a different root to work around a failed request.

## Files and approvals

Bind the Files view to the same connector. Open one folder at a time, or enter its relative path and reload. For the next page use the reported offset. Start again at 0 in a new folder. The view returns up to 50 rows per request and Chat up to 10. Inspect a single path for the quoted strong ETag. The server panel shows advertised methods. An advertised method still requires an explicit grant. Size -1 means unknown.

On `partial`, inspect each item’s HTTP status and property errors before proceeding. An `offline` result means the server could not be reached. Reconnect and reload. For `rateLimited`, wait the reported delay. On `restricted`, check permissions. An `unavailable` result can mean a missing folder or a timed-out server. None of these states proves the folder is empty.

Select a regular file in the list and choose **Preview selected file**. This manual action (`previewfile`) uses the path and quoted strong ETag from that row. It needs a known size and a supported format. For a PDF, choose a page from 1 to 500 within the document. The host checks the version and length again after reading. If the file changed, reload and select it again. Preview produces no save handle and needs no local output folder.

| Action | Extra grants beyond dav.list | Safeguard |
| --- | --- | --- |
| Inspect or browse | None | One item or one level in the selected root |
| Preview selected file | dav.read | Read only the selected version, without staging a copy |
| Upload new | dav.create, dav.read, local source list/read | New path only, verified by SHA-256 read-back |
| Replace | dav.replace, dav.read, local source list/read | Current strong ETag, conditional support and approved digest |
| Download and preview a temporary copy | dav.read, authorized output for local save | A temporary selection expires on edits or failure |
| Save a copy | Local output create | New local name with original extension |
| Create a folder | dav.create | One new folder below an existing parent |
| Copy | dav.create | File only, matching strong ETag, new path in this root |
| Move or rename | dav.move | Same checks as copy, with source absence verified afterwards |
| Recent files | dav.sync | Separate network grant and read-only automation for refresh |

Each action must also be enabled in the binding. Local grants are independent of remote access. Pick a single source or directory on the workspace host for upload, and choose an output directory to save a download. Supply the output name and PDF page before downloading, or page 1 for other formats. Preview is optional. Changing fields invalidates the previous result. If a preview is unsupported, download again before saving. Upload and download are limited to 32 MiB per file. Check the source name, hash, destination and operation at approval. Allow each write separately. Approved copies and moves verify metadata and location. Download to check the contents when necessary.

For a rename, keep the parent folder and supply the new full path. Use a new upload path when a server lacks a strong ETag or does not honor conditional requests. Replacement requires a 412 response to the host's read-only mismatched HEAD probe. The server must enforce conditions on writes. After 409 or 412, inspect again and seek a fresh decision. If the outcome is unknown, inspect the old path, the proposed new path and the receipt. Do not resend automatically. The WebDAV copy and move actions stay in one root. The connector has no delete, recursive tree or sharing actions.

## Save a copy between locations

In Files → Locations select a file, choose the copy action, then check both connections, folders, the name and the transfer direction. The host can copy one supported regular file of at most 192 KiB at a time. The Area must permit browsing at both ends. For WebDAV as the source, enable `download` with `dav.read`. For WebDAV as the destination, enable `upload` with `dav.create` and `dav.read`. Both need `dav.list`. A metadata-only grant cannot transfer file contents.

The host requires a current strong ETag and an exact file size for the WebDAV source. A WebDAV destination requires a complete directory listing and a strong folder ETag. After approval the host rechecks the selected versions, creates a new file without replacing an existing item and verifies its contents. The source stays in place. If a reply is lost, inspect the destination and receipt before making another request. This handoff is independent of same-root copy and local save. Chat, scheduled refresh and the widget cannot request a transfer.

## Recent files

Bind the widget to the same connector and select a read-only scheduled refresh with network access if needed. The widget reads the last committed snapshot of up to eight direct children by modification time. It does not issue live directory requests. Times display in local time. A missing time can make the result partial. Failed refreshes leave the previous snapshot marked stale. An unavailable snapshot is distinct from an empty folder. Check the selected account and last successful time before relying on it. The snapshot is a host cache and cannot serve as a backup.

## Retention and rollback

Aides 0.8.0 can keep WebDAV 1.0.0. The newer package preserves the existing connector, resource, Files view, recent widget and temporary download workflow. Review the update, check the retained root and re-enable the required operations and page bindings. Enable `previewfile` only where needed. The upgrade does not add grants. Review any scheduled refresh separately.

There is no component database or migration. Revoking a grant or removing the component leaves user files intact. Disconnect to invalidate the host connection and revoke the app password at the server separately. Rebind after credential rotation. Confirm access before resuming. Never retry a write after an unknown outcome without checking the receipt and server. On upgrade failure keep the last verified compatible installation. Back up user files independently.

## Verify

Use Node.js 24.12+ and a reviewed components checkout supporting host v1 at 0.8.1. Use the same revision as the two pinned workflows. Export AIDES_COMPONENT_CLI with the absolute path to cli/index.mts. Use an empty output directory.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

For a local upgrade check, set `AIDES_DEBUG_SERVER` to an isolated debug executable and run `node /path/to/components/cli/isolated.mts dist/webdav-1.1.0.zip - /path/to/webdav-1.0.0.zip`. Keep each ZIP beside its checksum. Also test separate roots, active bindings, revocation and removal with disposable data before requesting release approval. Keep the manifest, tag and checksum aligned.

The normal, degraded, offline and access fixtures under test/fixtures/ cover ordinary listings, partial errors, connection failures, stale snapshots and limited or unavailable service. With a debug AidesDesktop set as AIDES_DESKTOP, preview both languages and repeat for empty, error and denied states.

~~~sh
node "$AIDES_COMPONENT_CLI" preview component views/files.json normal test/fixtures/normal.json en
node "$AIDES_COMPONENT_CLI" preview component widgets/recent.json normal test/fixtures/degraded.json zh-Hans
~~~

English is the source and fallback language. Add optional translations under component/locales/ using canonical BCP 47 file names. Translate labels only. Keep operation IDs, ETags, paths, receipt values and caller grants unchanged.
