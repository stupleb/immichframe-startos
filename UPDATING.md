# Updating the upstream version

Upstream is ImmichFrame's official image on GHCR, `ghcr.io/immichframe/immichframe`,
pinned by tag and digest in `startos/manifest/index.ts`. It is built from the
[immichFrame/ImmichFrame](https://github.com/immichFrame/ImmichFrame) release of the
same name, and the package version is that tag without its `v`, e.g. `1.0.39.0:0`.

## Determining the upstream version

ImmichFrame tags releases `vX.Y.Z.W` on GitHub and pushes the image with the same tag:

```bash
gh release view -R immichFrame/ImmichFrame --json tagName -q .tagName
docker manifest inspect ghcr.io/immichframe/immichframe:vX.Y.Z.W | jq -r '.manifests[].platform | "\(.os)/\(.architecture)"'
```

Ignore `latest`. Both `linux/amd64` and `linux/arm64` must be listed.

## Applying the bump

1. Set `images.immichframe.source.dockerTag` to
   `ghcr.io/immichframe/immichframe:vX.Y.Z.W@sha256:<digest>`, with the index digest from
   `docker buildx imagetools inspect ghcr.io/immichframe/immichframe:vX.Y.Z.W`, and the
   version in `startos/versions/current.ts`, then read the release notes, especially any
   breaking change and the minimum Immich version.
2. Check what the package relies on, in the new tag:
   - `ImmichFrame.WebApi/Services/AdminAuthService.cs` still reads
     `IMMICHFRAME_ADMIN_PASSWORD` and lets it win over the stored password.
   - `ImmichFrame.WebApi/Services/SettingsSource.cs` still keeps settings in the
     database while `IMMICHFRAME_CONFIG_SOURCE` is unset. Its `file` mode turns
     off the admin API the package writes through.
   - `ImmichFrame.WebApi/Controllers/AdminController.cs` still serves
     `GET`/`PUT /api/Admin/Settings` behind `Bearer <admin password>`, and
     `ServerSettings.cs` still names `General.authenticationSecret`,
     `Accounts[].immichServerUrl` and `Accounts[].apiKey`. `startos/utils.ts`
     and `startos/main.ts` write those.
   - The Dockerfile still runs as uid 1000 with the settings database in
     `/app/Config`, and `PooledImmichFrameLogic.cs` still downloads to
     `ImageCache` beside the executable.
   - The final stage is still an ASP.NET Core image, which listens on the
     port in `ASPNETCORE_HTTP_PORTS`; every slideshow after the first runs on
     its own port.
   - The **API Key Permissions** list in `docs/docs/getting-started/configuration.md`
     still matches `immichKeyPermissions` in `startos/utils.ts`, which adds
     `user.read`. A new permission also has to be added to
     `dependentKeyPermissions` in immich-startos before **Connect Immich** can
     request it.
3. If ImmichFrame's minimum Immich version (`MinimumSupportedVersion` in
   `ImmichFrame.WebApi/Helpers/ImmichServerVersionChecker.cs`) moved past
   `immichMinVersion` in `startos/utils.ts`, raise it: the Immich dependency,
   **Connect Immich**, the **Immich Access** check and **Add External Immich** all
   read it. Then change the version `README.md` and `instructions.md` give.
4. Install the build, run **Connect Immich**, approve the request in Immich's
   tasks, and confirm the slideshow serves photos.
