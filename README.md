<p align="center">
  <img src="icon.svg" alt="ImmichFrame Logo" width="21%">
</p>

# ImmichFrame on StartOS

> Everything not listed in this document should behave the same as upstream
> ImmichFrame. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[ImmichFrame](https://github.com/immichFrame/ImmichFrame) turns a browser, tablet, TV or photo frame into a slideshow of photos from one or more Immich servers. This package runs one copy of it per slideshow, each with its own photos, display settings, addresses, access secret, admin password and time zone, and can connect the slideshows to Immich on the same server with a read-only key that the user approves in Immich.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

The package builds ImmichFrame from upstream's source, the `ImmichFrame` submodule pinned at the release tag, for x86_64 and aarch64. Its `Dockerfile` is upstream's with one step added, applying `patches/` before compiling; the image keeps upstream's entrypoint (`dotnet ImmichFrame.WebApi.dll`) and runs as uid 1000.

One patch is carried, `0001-await-account-fallback.patch`. On a slideshow with more than one account, ImmichFrame picks which account to ask for a photo with a Bloom filter per account, which names the wrong account about once in a hundred. Upstream's fallback to the next account never runs, so Immich's refusal (`400 Not found or no asset.view access`) became a `500` and the frame showed its "immich-server is offline" page for that photo. The patch makes the fallback run.

Each slideshow is a separate ImmichFrame server: upstream has no way for frames to show different photos from one server. Slideshow `<id>` (`main` for the first) gets a subcontainer `immichframe-<id>` running three steps in order:

- `chown-<id>` — a oneshot, as root, that gives uid 1000 the slideshow's folders on the `config` and `cache` volumes.
- `immichframe-<id>` — the ImmichFrame server, listening on the slideshow's own port (`ASPNETCORE_HTTP_PORTS`): 8080 for the first, the lowest free port from 8081 for the others.
- `apply-settings-<id>` — a oneshot that, once the server is listening, writes the StartOS-owned settings into it through its admin API (see [File Models](#file-models)).

`main` is a `Daemons.dynamic` reconciler, so adding or removing a slideshow, or changing its access or Immich accounts, starts, stops or re-runs only that slideshow's steps. Renaming a slideshow, or changing its admin password or time zone, restarts that slideshow's server only: the name is part of its health check, and the other two reach it through the environment.

## Volume and Data Layout

Three volumes. Each ImmichFrame server keeps all of its own settings, Immich accounts and API keys included, in one SQLite database.

| Volume    | Mount point       | Holds                                                                                         |
| --------- | ----------------- | --------------------------------------------------------------------------------------------- |
| `config`  | `/app/Config`     | `immichframe.db`, ImmichFrame's settings database                                             |
| `cache`   | `/app/ImageCache` | photos ImmichFrame downloads when **DownloadImages** is on in its admin page; empty otherwise |
| `startos` | not mounted       | `store.json`                                                                                  |

The first slideshow mounts the volume roots. Every other slideshow mounts `slideshows/<id>` on both `config` and `cache`, so the first slideshow's `/app/Config` also contains the others' folders. Removing a slideshow in **Manage Slideshows** deletes both of its folders, and retires its host with any domains added to it.

## File Models

The package writes no ImmichFrame configuration file; each server's settings database is the source of truth and is edited in its admin page. The package keeps its own state in `store.json`, fills in missing defaults at every init, and pushes some of it into those databases: `apply-settings-<id>` runs when that slideshow starts, and again whenever its access, secret, admin password or accounts, the connected keys, or Immich's address change.

`store.json` holds:

- `slideshows` — one entry per slideshow, written by **Manage Slideshows**; the first, `main`, always exists:
  - `id`, `name` (`null` for an unnamed first slideshow) and `port`.
  - `access` — `private` or `public`; unset on the first slideshow until **Manage Slideshows** first runs.
  - `secret` — the slideshow's access secret. It stays stored while the slideshow is public. `apply-settings-<id>` writes it to ImmichFrame's **AuthenticationSecret** setting while access is private, and clears that setting while it is public, so a value typed into the admin page is replaced.
  - `adminPassword` — unset on the first slideshow until **Manage Slideshows** first runs. It reaches that slideshow's server as `IMMICHFRAME_ADMIN_PASSWORD`, which ImmichFrame reads on every start and which overrides the **AdminPassword** setting in its admin page, so that setting has no effect. It opens that slideshow's admin page only.
  - `timeZone` — `UTC` until chosen. It reaches that slideshow's server as `TZ`. ImmichFrame uses it for calendar events; each frame's clock runs in the browser's own time zone.
  - `accounts` — the Immich user ids, out of `immichConnections`, whose photos it shows. **Immich Access** adds the account an approval chose, and **Disconnect Immich** removes it. `apply-settings-<id>` adds an ImmichFrame account carrying each one's key that the server lacks, moves an account still carrying one of its replaced keys to the current key, filters included, removes accounts carrying a connected or replaced key that is not listed, and rewrites the server URL of the listed ones: Immich's current bridge address, or the account's own `serverUrl`. While Immich on this server has no address, accounts from it are left as they are. Every other field of those accounts, and every account carrying another key, belongs to the user.
- `immichConnections` — one entry per account added by **Connect Immich** or **Add External Immich**: an id, its email or the name given to it, the key's secret, `serverUrl`, and `replacedKeys`, the keys it used before while a slideshow may still hold one. Every slideshow showing that account uses the same key.
  - From **Connect Immich**, the id is the Immich user id and `serverUrl` is `null`.
  - From **Add External Immich**, `serverUrl` is that server's address and the id is `external-` plus a hash of the address and the Immich user id, or of the key when it lacks `user.read`, so it never matches an account of Immich on this server.
- `immichRequest` — the **Connect Immich** request that Immich has not accepted yet, or `null`: its key, the optional label it was sent with, and the slideshows chosen for it.

## Dependencies

Immich is an optional dependency, declared only while **Connect Immich** has an account connected or a request waiting. It must be running, but no health check is required. Uninstalling Immich with accounts still connected leaves it declared, and listed as missing, until **Disconnect Immich** removes the last one.

ImmichFrame reaches it over the StartOS bridge with a key it generates itself. **Connect Immich** sends Immich only the key's SHA-256, through Immich's hidden `request-access` action, and raises a task on Immich's `approve-access` action, in which the user approves the request and confirms the account. Immich then stores the key under that account as `StartOS: immichframe`, one key per account. The key carries `album.read`, `album.statistics`, `asset.read`, `asset.statistics`, `asset.view`, `face.read`, `memory.read`, `person.read`, `person.statistics`, `tag.read` and `user.read`; the last lets ImmichFrame read which account was chosen from `GET /api/users/me`. **Disconnect Immich**, and uninstalling ImmichFrame, delete keys through Immich's `revoke-access` action. Immich servers elsewhere are not dependencies: their accounts are added with **Add External Immich**, or by hand in a slideshow's admin page, and never count towards the dependency. Every Immich server must run Immich 4.0.0 or newer, and not a 4.0.0 pre-release; ImmichFrame logs an older one as unsupported, and the slideshow may not work.

## Network Access and Interfaces

Each slideshow has its own host, with two interfaces on its port.

| Interface              | Type | Port            | Protocol | Purpose                                              |
| ---------------------- | ---- | --------------- | -------- | ---------------------------------------------------- |
| `ui` / `ui-<id>`       | `ui` | the slideshow's | HTTP     | the slideshow at `/`                                 |
| `admin` / `admin-<id>` | `ui` | the slideshow's | HTTP     | the admin page at `/admin`, which calls `/api/Admin` |

The first slideshow keeps host `ui-multi` and interfaces `ui` and `admin`, so its addresses and domains never change; the others use host `slideshow-<id>`. A named slideshow's interfaces are called **Slideshow (name)** and **Admin (name)**.

A private slideshow's page asks for its secret, and the ImmichFrame app takes it in a field of its own; the admin page signs in with that slideshow's admin password instead. ImmichFrame's web client stores the secret in the browser's local storage, or in the app's settings, and sends it as a `Bearer` token on every API call. Without it, the asset endpoints answer 401. `/api/Config` (display settings) answers without it, as upstream.

## Installation and First-Run Flow

ImmichFrame cannot start until **Manage Slideshows** has run (see [Tasks](#tasks)). Manage Slideshows defaults to private, so the first slideshow is locked from the start unless the user chooses public. Because the password always arrives through the environment, ImmichFrame's anonymous first-run screen at `/admin`, where whoever arrives first chooses the admin password, never appears.

ImmichFrame starts with one slideshow and no Immich account, and shows a hint saying so. Accounts come from **Connect Immich**, **Add External Immich** or a slideshow's admin page.

## Actions

Four actions, all user-facing. **Manage Slideshows** holds everything that belongs to a slideshow; **Connect Immich**, **Add External Immich** and **Disconnect Immich** link and unlink Immich accounts. Only **Manage Slideshows** restarts anything, and only the slideshows whose name, admin password or time zone it changes, for a few seconds each.

- **Manage Slideshows** — run on install (its task asks for it), and whenever a slideshow is added, removed or changed. Repeatable. It refuses to remove the first slideshow, an unnamed slideshow other than the first, and two slideshows with the same name. It keeps only accounts that are still connected, and an account connected while its form was open keeps the slideshows its approval chose. It saves the first slideshow first, whatever the order in the form. Its form shows each slideshow's stored access secret and admin password, so it is where they are read again.
  - A slideshow's secret is kept while it is public, so making it private again restores it and frames that already have it keep working. A new secret is for a lost frame: every frame of that slideshow then needs it entered again.
  - A slideshow's admin password opens its own admin page only; changing it cuts off whoever had the old one.
  - A new slideshow starts on the first slideshow's time zone, with an empty settings database. Removing one deletes its folders and retires its host, with any domains added to it.

- **Connect Immich** — hidden while Immich isn't installed on this server, and disabled, naming the Immich version needed, while the Immich on this server is too old for ImmichFrame. Both services must be running. The **Immich Account Email** goes to Immich as the request's label, shown with the request, and into the task's prefill, so the approval form opens with the account of that email selected; the user can pick another. It generates a key, stores it with the label and slideshows as `immichRequest`, and asks Immich for access with it, passing `noTask`. Immich answers with the request's id, and ImmichFrame raises the task in which the user approves the request and confirms the account, or denies it; the **Immich Access** health check waits meanwhile. An Immich whose `request-access` form has no `noTask` field raises that task on its own page, with no account selected. Once Immich accepts the key, the account is added to the chosen slideshows, showing its whole library. Approving an account that is already connected makes Immich delete that account's old key, and ImmichFrame swaps the new key into every slideshow showing it, keeping its filters, and adds it to any newly chosen slideshow. Run it once per person. Running it again while a request waits withdraws that request first; if Immich has approved it in the meantime, it fails and asks to be run again in a few seconds, once that account is added.
- **Add External Immich** — always shown; ImmichFrame must be running. It takes the address of an Immich server elsewhere, an API key made in one of its accounts, an optional name and the slideshows to show it on. It refuses a server whose `GET /api/server/version` reports an Immich older than 4.0.0, or a 4.0.0 pre-release. It then tries the key on that server's `GET /api/users/me`, and refuses a server it cannot reach and a key the server answers 401 to. A key without `user.read` is answered 403: it is accepted, but needs the name, and counts as an account of its own. The account then appears in **Manage Slideshows** as its email, or the name, followed by the server's host, and the chosen slideshows show its whole library. Adding an account that is already there swaps the new key into every slideshow showing it, keeping its filters. Run it once per person. ImmichFrame's container must reach and trust the server: a public address, or one whose certificate a public authority signed; plain `http` works where the network allows it.
- **Disconnect Immich** — shown while an account is connected or a request waits. For an account from Immich on this server, it deletes the key in Immich, removes the account carrying it from every slideshow, and drops the Immich dependency when nothing is left. For an account of a server elsewhere, it removes the account from every slideshow and leaves the key for its owner to delete in that Immich. For a waiting request, it withdraws the request and clears Immich's task. Immich has to be running for its own accounts and requests, unless it is uninstalled, which already took its keys.

## Tasks

The package raises two tasks.

- **Manage Slideshows** — `critical`, raised while a slideshow has no admin password, or isn't public and has no secret, which is the case for the first slideshow after install. It blocks ImmichFrame from starting, and clears as soon as the action runs. It can't come back, since the form requires both for every slideshow. An update keeps the admin password, access and secret the install already had, so it raises no task.

- **Approve Access** — `important`, a task on Immich's action of that name, raised by **Connect Immich** and shown on ImmichFrame's page while Immich is a declared dependency. Its prefill carries the request's id and the email entered. It clears when the user approves or denies the request, and when **Disconnect Immich** or another **Connect Immich** withdraws it. The form, its warning and the account list are Immich's; ImmichFrame writes only the reason.

## Health Checks

One check per slideshow, one for Immich, and one for shared albums while a slideshow uses **Show shared albums**. All use the SDK's default 10-second grace period.

- **Web Interface** (`immichframe-<id>`; **Web Interface (name)** for a named slideshow) — that slideshow's server is listening on its port. It passes within seconds of start. If it fails, read the service log: ImmichFrame exits at startup when `/app/Config` is not writable (`Cannot open the settings database`), which the `chown-<id>` step prevents.
- **Immich Access** (`immich-access`) — present while Immich is installed, every 15 seconds; `disabled` while no account from Immich on this server is connected and no request waits. Accounts of servers elsewhere are not checked. It fails, naming the version needed, while the Immich installed on this server is too old for ImmichFrame. While a request waits, it tries the pending key on Immich's `GET /api/users/me`. While Immich answers 401 it reports `loading` with `waiting`, asking for approval in the Approve Access task, and, since Immich answers a pending and a denied request alike, for **Disconnect Immich** to stop asking or **Connect Immich** to ask again. Once Immich accepts the key, it records the account on the chosen slideshows. A key the approval replaced is revoked once no slideshow holds it. With no request waiting, it tries every connected account's key, and fails, naming the accounts, when Immich refuses one: the key was deleted in Immich, the Immich account was deleted, or Immich was reinstalled or restored from an older backup. It also reports `loading` while Immich is stopped or not answering, and fails when Immich answers anything else. It fails with "Immich has no address ImmichFrame can reach" when Immich is installed but StartOS has no binding for its web interface, as while Immich is still installing. If it persists with Immich installed and running, an Immich release has moved that interface and ImmichFrame needs updating.
- **Shared Albums** (`shared-albums`) — present while a slideshow has **Show shared albums** on, or still lists albums the option added; every 60 seconds. It reports how many shared albums the slideshows show, and `loading` while an Immich server does not answer, when the albums already shown stay. Item 4 of [Limitations and Differences](#limitations-and-differences) says what it does.

An unreachable or too-old Immich server does not fail a slideshow's **Web Interface** check: ImmichFrame logs it as critical and keeps running, and the slideshow may then show no photos.

## Backups and Restore

The `startos` and `config` volumes are copied whole, every slideshow's folder included, while ImmichFrame is stopped, so the settings databases are captured at rest. `cache` is excluded: it holds only copies of photos that ImmichFrame downloads again from Immich.

A restored ImmichFrame keeps its slideshows, admin passwords, access secrets, accounts and keys. Restored onto a server that no longer has ImmichFrame installed, every slideshow gets new port numbers from StartOS: a frame on a domain keeps working, but a frame on an address with a port needs the new address, and its secret again. A connected account's key works only while Immich still holds it. Uninstalling ImmichFrame revokes its keys, and Immich restored from a backup taken before the approval has none of them: run **Connect Immich** and choose the same account, which swaps the new key in and keeps the account's filters. A reinstalled Immich has new accounts as well, so first disconnect each old one, which drops its filters, then connect again.

## Limitations and Differences

What differs from upstream ImmichFrame, or is out of reach on StartOS:

1. Each slideshow's admin password, access secret and connected Immich accounts, those from **Connect Immich** and **Add External Immich** alike, are owned by **Manage Slideshows**. Their fields in an admin page are overridden: the admin password always, the access secret and the connected accounts the next time that slideshow's settings are applied. Filters on a connected account (albums, people and the rest) belong to the admin page.
2. Over the LAN, frames open an `https` address signed by the server's root CA, until the LAN gateway is marked secure (`start-cli net gateway set-secure`), which also offers the interface's plain `http` address there. The ImmichFrame Android app declares no network security config, so on Android 7 and later it ignores a root CA installed from Android's settings, which is where StartOS's trust guide puts it, even though browsers on the same device accept it. The app needs a public domain with a publicly trusted certificate, or that plain address. A device with root access can add the root CA to the system certificate store instead, which every app trusts. Over plain `http`, the access secret and the admin password cross the network unencrypted.
3. A slideshow's two interfaces share one host, so a domain added to either serves both: `/admin` is reachable on a public slideshow domain, behind that slideshow's admin password. ImmichFrame serves only from the root of a domain, so every slideshow a frame reaches over a public domain needs a domain of its own.
4. ImmichFrame takes albums by ID only and has no setting for "every album shared with this account". **Show shared albums** in **Manage Slideshows** stands in for one: a `shared-albums` health check asks each account's Immich server once a minute for the albums each of the slideshow's accounts does not own (`GET /api/albums?isOwned=false`) and writes them into that account's **Albums** through the admin API, removing only the IDs it added itself. With no album left, such an account falls back to its whole library, as any account without filters does.
5. A person usually has a different ID in each account: Immich groups faces into people within a people cluster group, and each account has its own unless its user joins another's. Each account's **People** takes the IDs that account sees.
6. Custom CSS (upstream's `custom.css` bind mount) is not supported.
7. `LOG_LEVEL` is fixed at `Warning`; at upstream's default, ImmichFrame logs every SQL statement.

---

## Quick Reference for AI Consumers

```yaml
package_id: immichframe
image: built from the ImmichFrame submodule (github.com/immichFrame/ImmichFrame) with patches/ applied
architectures: [x86_64, aarch64]
subcontainers: [immichframe-<id>] # one per slideshow; <id> is main for the first
volumes:
  config: /app/Config
  cache: /app/ImageCache
  startos: null
file_models:
  - store.json
startos_managed_env_vars:
  - IMMICHFRAME_ADMIN_PASSWORD
  - TZ
  - LOG_LEVEL
  - ASPNETCORE_HTTP_PORTS
dependencies: [immich]
interfaces: # first slideshow; others add ui-<id> and admin-<id> on host slideshow-<id>
  ui: { type: ui, port: 8080 }
  admin: { type: ui, port: 8080 }
actions:
  - manage-slideshows
  - connect-immich
  - add-external-immich
  - disconnect-immich
tasks:
  - { action: manage-slideshows, severity: critical }
health_checks:
  - immichframe-<id> # one per slideshow
  - immich-access
  - shared-albums # while a slideshow uses Show shared albums
```
