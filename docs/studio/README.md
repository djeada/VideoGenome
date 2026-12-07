# Studio interface previews

Unmodified Chromium screenshots of the Studio, written by its browser tests on
2026-12-07. The sample copy and the clips are the repository's own. The tests run
with reduced motion, so clips show their poster frames; the moving version is the
recording in the [main README](../../README.md#see-it-in-the-studio).

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Showcase | [Open](studio-showcase-desktop.png) | [Open](studio-showcase-mobile.png) |
| Template library | [Open](studio-library-desktop.png) | [Open](studio-library-mobile.png) |
| Video editor | [Open](studio-editor-desktop.png) | [Open](studio-editor-mobile.png) |

![Studio showcase](studio-showcase-desktop.png)

![Studio template library](studio-library-desktop.png)

![Studio video editor](studio-editor-desktop.png)

To reproduce the screenshots and interactive checks:

```bash
VIDEOGENOME_UI_ARTIFACTS=/tmp/vg-studio-ui python -m unittest tests.test_studio_ui -v
```

The tests use an isolated workspace and an FFmpeg-only test pipeline to exercise
the editor without producing optional media or calling a writing model.
