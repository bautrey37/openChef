# Releasing

Releases are cut by hand when a milestone is done. Each one publishes a signed APK as the GitHub release `v<version>`.

## Cut a release

1. Add the release's entry to the top of [`CHANGELOG.md`](../CHANGELOG.md) and push it to `main`. Write it for people who use OpenChef, from the milestone's closed issues, in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format: a `## <version> - <YYYY-MM-DD>` heading, then `### Added`, `### Changed`, `### Fixed` or `### Removed` as needed. Call out anything self-hosters must do when they update.
2. Check that CI is green on `main`.
3. Open **Actions** → **Release** → **Run workflow** and enter the version, for example `0.1.0`.
4. Replace the generated release notes with that entry.

The workflow refuses a version that already exists. The workflow's run number becomes the Android `versionCode`, so each release installs over the one before.

## Install on a phone

Open the release on the phone and tap the `.apk`. While the repo is private, log in to GitHub in the phone's browser first.

The debug APKs that CI builds on every push come zipped and are signed with a new key each time, so they can't update each other. Use them only with `adb install`.

## Signing key

Android installs an update only if it is signed with the same key as the installed app. Debug builds get a new key on every CI run, so releases are signed with one fixed key instead.

The key lives in a PKCS12 keystore, locked with a password. Create it once, outside the repo. Docker stands in for a local JDK:

```sh
mkdir -p ~/keys
docker run --rm -it -v ~/keys:/keys eclipse-temurin:21-jdk keytool -genkeypair \
  -keystore /keys/openchef-release.p12 -storetype PKCS12 -alias openchef \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=OpenChef"
```

Store it as two repo secrets. The second command prompts for the password:

```sh
base64 -i ~/keys/openchef-release.p12 | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
```

On Linux, use `base64 -w0 ~/keys/openchef-release.p12`.

Only the workflow's signing step reads the secrets. It decodes the keystore on the runner, signs the APK with `apksigner` and verifies it. Gradle never sees the key, and only the publish job can write to the repo.

GitHub secrets can't be read back, so back up the keystore and its password somewhere else, such as a password manager.

- **Lost key:** no release can update an installed app again. Make a new key; every install has to be removed and installed again.
- **Leaked key:** someone could build an APK that installs over OpenChef. Make a new key, replace both secrets and reinstall.
