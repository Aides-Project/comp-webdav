# WebDAV for Aides

Use a WebDAV or Nextcloud folder over HTTPS. Aides 0.8.0 or later with matching host v1 support is required. Install in production only via the signed official catalog. Development ZIPs belong in isolated debug workspaces.

## Connect a folder

1. Enable the installation in an Area. On the host register one WebDAV account per remote root with a distinct display name. Enter the full HTTPS endpoint, including its port and encoded root, for example `https://dav.example:8443/remote.php/dav/files/test/Work%20Space/`. Use a username without a colon and a dedicated app password. Never paste secrets into Chat or a path. The manifest origin is a reserved placeholder. Only the host uses the registered endpoint.
2. Keep private networking off for public servers. Authorize it explicitly for a trusted LAN root. A valid TLS certificate is required. Redirects, credentials in URLs and cross-root operations are refused. Grant only the selected account, the resource `dav` and needed operations in each Area.
3. Allow `dav.list` for directory metadata. To ask Chat about files, also allow `dav.agent` and the chosen `dav.local` or `dav.cloud` destination. Select the connection and Skill explicitly. Cloud use needs separate approval. Remote file names and metadata can be sensitive. File bytes are excluded from Chat.
4. Ask “Which files in Reports changed yesterday?” Use original relative paths like `报告/图 100%.txt` inside the component. An empty folder path means the registered root. Do not enter a URL or encode segments. Ambiguous percent escapes, dot segments and leading or trailing slashes are rejected.

## Retention and rollback

There is no component database or migration. Revoking a grant or removing the component leaves user files intact. Disconnect to invalidate the host connection and revoke the app password at the server separately. Rebind after credential rotation. Confirm access before resuming. Never retry a write after an unknown outcome without checking the receipt and server. On upgrade failure keep the last verified compatible installation. Back up user files independently.

## Verify

Use Node.js 24.12+ and a reviewed components checkout matching both workflow pins. Set AIDES_COMPONENT_CLI to its absolute cli/index.mts path. Use an empty output directory.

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
