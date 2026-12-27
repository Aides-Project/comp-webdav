# WebDAV for Aides

[简体中文](README.zh-Hans.md)

## Overview

Browse a WebDAV or Nextcloud folder in Aides. Use Chat to find a report by
name or modification time, then open **WebDAV files** to review the file or
save a copy. The workspace host handles credentials and transfers. The WebDAV
Skill can read authorized metadata but cannot fetch file contents.

The 1.3.0 development package keeps manual WebDAV and adds a separate
**Nextcloud** connection. You can keep using the old folder while another
account is disconnected. This build requires a host with the Nextcloud
service profile. The account, folder, model and scheduled refresh are opt-in.

## Features

- Browse one folder at a time and inspect individual files.
- Download a temporary copy, preview it and save it under a new local name.
- Upload a new file or separately approve replacement of a specific version.
  The host verifies uploads by comparing SHA-256 digests.
- Create a folder, copy a file, or move or rename a file within the selected
  root. These actions cannot overwrite another file.
- See recent items from a snapshot of up to eight entries after a separately authorized refresh.
- For Nextcloud, review up to 50 versions of one selected file. The host checks
  its path and current strong ETag before and after the request. A partial list
  can omit older revisions. To restore a version, use the server's own interface.

The connector does not delete files, process whole trees or change sharing.
WebDAV 1.0.0 uses temporary downloads for previews and keeps copies in one root.

## Getting started

Install WebDAV through the official signed Aides catalog. GitHub Releases
provide change notes only.

### Nextcloud sign-in

1. In Settings → Accounts choose Nextcloud for WebDAV. Confirm the instance
   address, including the HTTPS port and deployment prefix. Use
   `https://cloud.example:8443/team` for an instance at `/team`. Leave off
   any login or DAV path. Only enable private networking for a trusted server.
   Your workspace host needs network access to this address.
2. Start with `dav.list`. Complete sign-in and any second factor in the
   initiating device's default browser. While the host waits for confirmation,
   you can cancel. After 20 minutes, start a new sign-in. Never paste an
   authorization link, polling token or password into Chat.
3. Choose one folder for the Nextcloud connector in the intended Area, such
   as `/Work Space`. Use `/` only to allow the whole file tree. Bind the
   Nextcloud view and browse one level. Inside this view, enter a relative
   name like `Reports` or leave the folder blank for the selected root.
4. To switch accounts, choose the other connection and select its folder
   again. Verify the Area and the displayed connection before proceeding.
   Reconnect to the same instance and identity after expiry. For a different
   deployment path or user, add a separate account.

The host uses [Login Flow v2](https://docs.nextcloud.com/server/stable/developer_manual/client_apis/LoginFlow/index.html)
and checks the current user through OCS. The login email can differ from
the user ID in the DAV path. A dedicated app password may allow broad
account access on the server. Aides holds it on the workspace host and
restricts operations to the chosen source, folder and grants. Calendar and
Contacts require their own sign-in, collection and permission decisions.

### Manual WebDAV connection

1. On your server, limit a dedicated user to the intended folder. Create a revocable app password. WebDAV uses a manual connection and needs no developer registration. Enable the component in the intended Area.
2. On the workspace host, create a distinct connection for each HTTPS folder. Choose a name that identifies the folder. Enter the WebDAV username without a colon and the full folder URL, for example `https://dav.example:8443/remote.php/dav/files/test/Work%20Space/`. Encode spaces as `%20` in the URL. Omit credentials, query parameters and fragments. Use the final URL with a valid TLS certificate. The host refuses redirects.
3. Leave private networking off for public servers. Enable it only for a trusted private endpoint reachable by the workspace host. Check the username, root and network setting **before** entering the app password in the native password field. The workspace host holds the credential. Keep it out of Chat, URLs and file paths. The manifest origin is a placeholder.
4. Start with **Browse the selected folder** (`dav.list`).
5. In the Area, select that connection, the resource `dav` and only the operations needed. Bind the Files view and browse one folder to confirm the expected contents. Inside the view, use unencoded relative paths like `报告/图 100%.txt`. A blank folder path means the selected root. Avoid URLs, ambiguous percent escapes, dot segments and leading or trailing slashes.

## Examples

- Open **WebDAV files**, enter `Reports` as the folder and reload. Inspect
  `Reports/June.pdf` to check its version before downloading it.
- With Chat access enabled, select **Manage WebDAV files** and the connection.
  Ask “Which files in Reports changed yesterday?” Check the time zone and
  any missing timestamps before relying on the answer.
- To keep the original, ask “Copy Reports/June.pdf to Archive/June.pdf.”
  Check the proposed source version and new path before approving. The
  destination folder must already exist and the new name must be free.

### Save or organize a Nextcloud file

Open **Nextcloud files** in the Area bound to the intended account and folder. Select the file in the list. **Preview selected file** reads that revision without saving it. **Show version history** needs separate access and shows at most 50 prior versions, newest first. You can inspect the list without restoring a version.

Choose **Download temporary copy** on that row to save a copy. Confirm the name, keep the extension and choose **Review new local copy**. You need storage permission and a writable output folder on the workspace host. You can change the name and preview page while the download is staged. If you change folders, edit other fields or lose access, return to the list and download again.

For a new upload, enter the full relative path of a new file, choose a permitted source file and verify its SHA-256. For replacement, copy, move or rename, inspect the current path and paste the quoted strong ETag. Review replacements separately. Copy and move require a new destination. To rename, change only the last path segment. If a request times out, check the receipt and both paths before retrying.

The host queries the [version collection](https://docs.nextcloud.com/server/stable/developer_manual/client_apis/WebDAV/versions.html)
by the selected file's server ID. Reload a moved or changed selection. Missing
version support can block the list without blocking ordinary browsing.

### Check Nextcloud file changes

Select **Check Nextcloud file changes** and the intended Nextcloud folder in the Area. Use an approved local model with `dav.list`, `dav.agent`, `dav.local` and the relevant read operation enabled. Ask “Which files in Reports changed yesterday?” Review the date, time zone and coverage. Each request checks up to ten items on one level. Request the next page separately. For a single item, ask “When did Reports/June.pdf change?” Use the native Nextcloud view for file contents, history and changes. Never paste sign-in details into Chat.

### Browse and inspect

Open one folder at a time, or enter its relative path and reload. For the next page use the reported offset. Start again at 0 in a new folder. The view returns up to 50 rows per request and Chat up to 10. Inspect a single path for the quoted strong ETag. The server panel shows advertised methods. An advertised method still requires an explicit grant. Size -1 means unknown.

For a partial result, inspect each item’s HTTP status and property errors before proceeding. Never treat a failed request as an empty directory.

### Recent files

In **Edit widgets**, choose **Recent WebDAV files** or **Recent Nextcloud files**. Each preview uses fictional names and modification times without contacting a server. Small shows one item, medium (the default) up to three and large up to six. The dashboard uses only the selected connection’s authorized snapshot.

**Recent Nextcloud files** reads the last snapshot for one folder. Choose the Nextcloud connection and folder in the Area, grant `dav.list` and `dav.sync`, and allow display and `snapshot`. To populate the widget, separately allow storage and automation for that folder and authorize a network schedule for `refresh`. The widget never runs that operation. The snapshot holds up to eight files or folders at this level, ordered by available modification times. Check the connection, status and last refresh before relying on the list. A missing or stale snapshot cannot confirm what is there now. Open **Nextcloud files** to check the current folder on the same connection.

For **manual WebDAV**, bind the widget to the same connector and select a read-only scheduled refresh with network access if needed. The widget reads the last committed snapshot of up to eight direct children by modification time. It does not issue live directory requests. Times display in local time. A missing time can make the result partial. Failed refreshes leave the previous snapshot marked stale. An unavailable snapshot is distinct from an empty folder. Check the selected account and last successful time before relying on it. The snapshot is a host cache and cannot serve as a backup.

## Requirements

- WebDAV 1.0.0 requires Aides 0.8.0 or later with host v1 support.
- Use a WebDAV account with a revocable app password and an HTTPS folder
  reachable from the workspace host. Configure the final URL directly.
- Conditional replacement requires a server that enforces version checks.
  For Chat, configure an Aides model and grant the chosen destination access.

## Permissions

Start with `dav.list` on the selected connection and resource. This grants
access to names and metadata in the selected folder.

For **Nextcloud**, grant `dav.agent` and `dav.local` only for explicitly
selected metadata queries using a local model. Chat cannot request file
bytes, versions or writes. Review changes in the native view. Grant
`dav.versions` only to see historical metadata for a current selection.
Saving a local copy needs storage permission and an approved destination.
Scheduled refresh needs separate storage, automation and network grants.
It uses a collection sync token when available. Otherwise the host compares
ETags one level at a time. Check the freshness indicator after failures.

For Chat with **manual WebDAV**, also grant `dav.agent` and the intended `dav.local` or `dav.cloud` destination. Cloud use needs separate approval. A local reviewer on a cloud request also needs local permission. Select the connection and Skill explicitly. The model can see authorized names and metadata, which can be sensitive. The WebDAV Skill cannot fetch file contents.

| Action | Extra grants beyond dav.list | Safeguard |
| --- | --- | --- |
| Inspect or browse | None | One item or one level in the selected root |
| Upload new | dav.create, dav.read, local source list/read | New path only, verified by SHA-256 read-back |
| Replace | dav.replace, dav.read, local source list/read | Current strong ETag, conditional support and approved digest |
| Download and preview a temporary copy | dav.read, authorized output for local save | A temporary selection expires on edits or failure |
| Save a copy | Local output create | New local name with original extension |
| Create a folder | dav.create | One new folder below an existing parent |
| Copy | dav.create | File only, matching strong ETag, new path in this root |
| Move or rename | dav.move | Same checks as copy, with source absence verified afterwards |
| Recent files | dav.sync | Separate network grant and read-only automation for refresh |

Each action must also be enabled in the binding. Local grants are independent of remote access. Pick a single source or directory on the workspace host for upload, and choose an output directory to save a download. For the manual WebDAV view, set the output name and PDF page before downloading, or use page 1 for other formats. Preview is optional. In manual WebDAV, changing fields invalidates the previous result. If a preview is unsupported, download again before saving. Upload and download are limited to 32 MiB per file. Check the source name, hash, destination and operation at approval. Allow each write separately. Approved copies and moves verify metadata and location. Download to check the contents when necessary.

For a rename, keep the parent folder and supply the new full path. Use a new upload path when a server lacks a strong ETag or does not honor conditional requests. Replacement requires a 412 response to the host's read-only mismatched HEAD probe. The server must enforce conditions on writes. After 409 or 412, inspect again and seek a fresh decision. If the outcome is unknown, inspect the old path, the proposed new path and the receipt. Do not resend automatically. The WebDAV copy and move actions stay in one root.

### Retention and rollback

Upgrading preserves the manual connector, folder and existing settings.
No new account or permission is created. For Nextcloud, review affected
connections before disconnecting. Local access ends even when the server
cannot confirm app password revocation. In that case remove the dedicated
password in the instance's personal security settings. Verify other
connections independently. To return to an earlier build, disconnect the
new source first, restore the previous verified package in the development
workspace and recheck the manual folder. No user file is migrated.

There is no component database or migration. Revoking a grant or removing the component leaves user files intact. Disconnect to invalidate the host connection and revoke the app password at the server separately. Rebind after credential rotation. Confirm access before resuming. Never retry a write after an unknown outcome without checking the receipt and server. On upgrade failure keep the last verified compatible installation. Back up user files independently.

## Development

### Testing WebDAV 1.3.0

WebDAV 1.3.0 is in development and requires Aides 0.8.6 or later with chatSummary v1, widgetPresentation v1 and Nextcloud host support. Aides 0.8.0 can keep WebDAV 1.0.0. The 1.3.0 development package preserves the existing connector, resource, Files view, recent widget and temporary download workflow. Review the update, check the retained root and re-enable the required operations and page bindings. Enable `previewfile` only where needed. The upgrade does not add grants. Review any scheduled refresh separately.

In **Settings → Accounts**, set up one connection per HTTPS folder. Where available, test the connection in Accounts. The host checks only that the exact root is a collection with a depth-zero PROPFIND. A public folder may allow this anonymously. Success alone cannot establish the account identity, permission to list children or permission to write.

### Read manual WebDAV folder metadata in Chat

With the intended folder and Skill selected, ask “What changed in Reports?”
or “Check Reports/June.pdf”. After an authorized browse or inspection,
the temporary card shows names, types, modification times, byte counts
and HTTP status codes. A size of −1 means unknown. A partial page or
denied request cannot confirm an empty folder.

The card omits paths, account and server details, version tags and file
contents. It cannot refresh, preview, save or change files. Open **WebDAV
files** on the same binding and select the file again for separate review.
If the card expires or access changes, check the connection before asking
for fresh metadata. An earlier card cannot authorize a transfer.

### Connection problems

If the connection test is rejected, check the exact username and the dedicated app password at the server. Replace a revoked password in Accounts for the same user and folder. Changing the user or root requires a new connection. For an unreachable server, check the host’s network, HTTPS certificate, port and folder address.

If two roots have the same name, check the connection and selected root before working. On hosts with Files → Locations, verify both there. The same username on two servers cannot authorize access to either root by itself. A paused or expired connection needs attention in Accounts. Resume it or reconnect to the intended root, then review the Area binding again. Never switch to a different root to work around a failed request.

On `partial`, inspect each item’s HTTP status and property errors before proceeding. An `offline` result means the server could not be reached. Reconnect and reload. For `rateLimited`, wait the reported delay. On `restricted`, test that connection in Accounts and compare server access with the Area binding. A denial can mean either a login problem or insufficient permission. An `unavailable` result can mean a missing folder or a timed-out server. None of these states proves the folder is empty.

### Preview without saving a copy

Grant `dav.read` in addition to `dav.list` for direct previews. Select a regular file in the list and choose **Preview selected file**. This manual action (`previewfile`) uses the path and quoted strong ETag from that row. It needs a known size and a supported format. For a PDF, choose a page from 1 to 500 within the document. The host checks the version and length again after reading. If the file changed, reload and select it again. Preview produces no save handle and needs no local output folder.

### Save a copy between locations

In Files → Locations select a file, choose the copy action, then check both connections, folders, the name and the transfer direction. The host can copy one supported regular file of at most 192 KiB at a time. The Area must permit browsing at both ends. For WebDAV as the source, enable `download` with `dav.read`. For WebDAV as the destination, enable `upload` with `dav.create` and `dav.read`. Both need `dav.list`. A metadata-only grant cannot transfer file contents.

The host requires a current strong ETag and an exact file size for the WebDAV source. A WebDAV destination requires a complete directory listing and a strong folder ETag. After approval the host rechecks the selected versions, creates a new file without replacing an existing item and verifies its contents. The source stays in place. If a reply is lost, inspect the destination and receipt before making another request. This handoff is independent of same-root copy and local save. Chat, scheduled refresh and the widget cannot request a transfer.

### Verify a development package

Use development ZIPs only in isolated debug workspaces. GitHub source
archives are unsuitable for installation.

Use Node.js 24.12+ and a components checkout that supports the `connectors/` package directory, chatSummary v1, widgetPresentation v1 and Nextcloud. The [workflow pin](.github/workflows/check.yml) needs a compatible upstream revision before release. Export AIDES_COMPONENT_CLI with the absolute path to cli/index.mts. Use an empty output directory.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/nextcloud-contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

For a local upgrade check, set `AIDES_DEBUG_SERVER` to an isolated debug executable and run `node /path/to/components/cli/isolated.mts dist/webdav-1.3.0.zip - /path/to/webdav-1.0.0.zip`. Keep each ZIP beside its checksum. Also test separate roots, active bindings, revocation and removal with disposable data before requesting release approval. Keep the manifest, tag and checksum aligned.

The normal, degraded, offline, restricted and access fixtures under test/fixtures/ cover ordinary listings, partial errors, connection failures, denied roots, stale snapshots and limited or unavailable service. With a debug AidesDesktop set as AIDES_DESKTOP, preview both languages and repeat for empty, error and denied states.

~~~sh
node "$AIDES_COMPONENT_CLI" preview component views/files.json normal test/fixtures/normal.json en
node "$AIDES_COMPONENT_CLI" preview component widgets/recent.json normal test/fixtures/degraded.json zh-Hans
~~~

English is the source and fallback language. Add optional translations under component/locales/ using canonical BCP 47 file names. Translate labels only. Keep operation IDs, ETags, paths, receipt values and caller grants unchanged.

## Contributing

Follow the [development checklist](AGENTS.md) and
[contribution guide](CONTRIBUTING.md). Include a synthetic regression case,
note new permissions and compatibility, and record the verified ZIP digest
in your pull request. Keep archives out of Git. Describe user-visible changes
in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE). Retain the copyright and permission notice in copies.
