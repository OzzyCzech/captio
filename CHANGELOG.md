# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `getTranscript`, `getText`, `listTranscripts`, `getVideoMetadata`, `formatTranscript` and `parseVideoId`.
- Retrieval of manual and automatically generated YouTube captions through the InnerTube player API (ANDROID client),
  with JSON (`json3`) captions and XML (`srv1`, `srv3`) fallback.
- Language selection: original language by default, ordered preferences, regional variants, `preferGenerated`,
  `generatedOnly` and `translateTo`.
- Output formats: text, Markdown, JSON, SRT and WebVTT, with optional timestamps.
- Typed `CaptioError` with machine-readable codes, consent page handling, bot-check, rate-limit and PO-token detection,
  bounded retries, timeouts and cancellation.
- `captio` CLI with stdin input, file output, track listing, metadata, verbose mode and meaningful exit codes.
- Standalone executables for macOS and Linux (x64, arm64) and Windows (x64) via `bun build --compile`.

[Unreleased]: https://github.com/OzzyCzech/captio/commits/main
