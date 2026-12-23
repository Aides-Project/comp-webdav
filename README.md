# WebDAV for Aides

Use a WebDAV or Nextcloud folder over HTTPS. Aides 0.8.0 or later with matching host v1 support is required. Install in production only via the signed official catalog. Development ZIPs belong in isolated debug workspaces.

## Connect a folder

1. Enable the installation in an Area. On the host register one WebDAV account per remote root with a distinct display name. Enter the full HTTPS endpoint, including its port and encoded root, for example `https://dav.example:8443/remote.php/dav/files/test/Work%20Space/`. Use a username without a colon and a dedicated app password. Never paste secrets into Chat or a path. The manifest origin is a reserved placeholder. Only the host uses the registered endpoint.
2. Keep private networking off for public servers. Authorize it explicitly for a trusted LAN root. A valid TLS certificate is required. Redirects, credentials in URLs and cross-root operations are refused. Grant only the selected account, the resource `dav` and needed operations in each Area.
3. Allow `dav.list` for directory metadata. To ask Chat about files, also allow `dav.agent` and the chosen `dav.local` or `dav.cloud` destination. Select the connection and Skill explicitly. Cloud use needs separate approval. Remote file names and metadata can be sensitive. File bytes are excluded from Chat.
4. Ask “Which files in Reports changed yesterday?” Use original relative paths like `报告/图 100%.txt` inside the component. An empty folder path means the registered root. Do not enter a URL or encode segments. Ambiguous percent escapes, dot segments and leading or trailing slashes are rejected.

## Files and approvals

Bind the Files view to the same connector. Open one folder at a time, or enter its relative path and reload. For the next page use the reported offset. Start again at 0 in a new folder. The view returns up to 50 rows per request and Chat up to 10. Inspect a single path for the quoted strong ETag. The server panel shows advertised methods. An advertised method still requires an explicit grant. Read the HTTP status and property errors on partial rows. Size -1 means unknown.

| Action | Extra grants beyond dav.list | Safeguard |
| --- | --- | --- |
| Inspect or browse | None | One item or one level in the selected root |
| Upload new | dav.create, dav.read, local source list/read | New path only, verified by SHA-256 read-back |
| Replace | dav.replace, dav.read, local source list/read | Current strong ETag, conditional support and approved digest |
| Download and preview | dav.read, authorized output for local save | A temporary selection expires on edits or failure |
| Save a copy | Local output create | New local name with original extension |
| Create a folder | dav.create | One new folder below an existing parent |
| Copy | dav.create | File only, matching strong ETag, new path in this root |
| Move or rename | dav.move | Same checks as copy, with source absence verified afterwards |
| Recent files | dav.sync | Separate network grant and read-only automation for refresh |

Each action must also be enabled in the binding. Local grants are independent of remote access. Pick a single source or directory on the workspace host for upload, and choose an output directory to save a download. Supply the output name and PDF page before downloading, or page 1 for other formats. Preview is optional. Changing fields invalidates the previous result. If a preview is unsupported, download again before saving. Upload and download are limited to 32 MiB per file. Check the source name, hash, destination and operation at approval. Allow each write separately. Approved copies and moves verify metadata and location. Download to check the contents when necessary.

For a rename, keep the parent folder and supply the new full path. Use a new upload path when a server lacks a strong ETag or does not honor conditional requests. Replacement requires a 412 response to the host's read-only mismatched HEAD probe. The server must enforce conditions on writes. After 409 or 412, inspect again and seek a fresh decision. If the outcome is unknown, inspect the old path, the proposed new path and the receipt. Do not resend automatically. No deletes, recursive tree changes, cross-root destinations or sharing changes are available.

## Recent files

Bind the widget to the same connector and select a read-only scheduled refresh with network access if needed. The widget reads the last committed snapshot of up to eight direct children by modification time. It does not issue live directory requests. Times display in local time. A missing time can make the result partial. Failed refreshes leave the previous snapshot marked stale. An unavailable snapshot is distinct from an empty folder. Check the selected account and last successful time before relying on it. The snapshot is a host cache and cannot serve as a backup.

## Retention and rollback

There is no component database or migration. Revoking a grant or removing the component leaves user files intact. Disconnect to invalidate the host connection and revoke the app password at the server separately. Rebind after credential rotation. Confirm access before resuming. Never retry a write after an unknown outcome without checking the receipt and server. On upgrade failure keep the last verified compatible installation. Back up user files independently.

## Verify

Use Node.js 24.12+ and a reviewed components checkout supporting host v1 at 0.8.0. Before enabling CI, confirm both workflow pins reference such a revision. A legacy pin requiring 0.9.0 blocks checks and release. Set AIDES_COMPONENT_CLI to its absolute cli/index.mts path. Use an empty output directory.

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

Test installation, separate accounts, revocation and removal with disposable data before requesting release approval. Keep the manifest, tag and checksum aligned.

The normal, degraded and access fixtures under test/fixtures/ cover ordinary listings, partial errors, stale snapshots and limited or unavailable service. With a debug AidesDesktop set as AIDES_DESKTOP, preview both languages and repeat for empty, error and denied states.

~~~sh
node "$AIDES_COMPONENT_CLI" preview component views/files.json normal test/fixtures/normal.json en
node "$AIDES_COMPONENT_CLI" preview component widgets/recent.json normal test/fixtures/degraded.json zh-Hans
~~~

English is the source and fallback language. Add optional translations under component/locales/ using canonical BCP 47 file names. Translate labels only. Keep operation IDs, ETags, paths, receipt values and caller grants unchanged.
