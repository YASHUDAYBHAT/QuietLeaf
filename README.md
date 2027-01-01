<div align="center">
<img src="extension/leaf128.png" width="88" alt="QuietLeaf logo">

# QuietLeaf

**A quieter browser, with controls for each site.**

![Chromium](https://img.shields.io/badge/Chromium-Manifest_V3-16483c)
![Version](https://img.shields.io/badge/version-9.5.0-246454)
[![License](https://img.shields.io/badge/code-GPL--3.0--only-35634a)](LICENSE)

[Download 9.5.0](https://github.com/YASHUDAYBHAT/QuietLeaf/releases/download/v9.5.0/QuietLeaf-9.5.0-Store.zip) · [History](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Support development](https://buymeacoffee.com/ragnaroko)
</div>

QuietLeaf uses Chromium’s built-in rules to block matching ad and tracker requests. You can pause protection on individual sites, choose a filtering level and adjust video controls independently.

| Goal | Where to start |
| --- | --- |
| Reduce clutter | Start with Balanced. Use the element picker for persistent page clutter. |
| Fix a broken page | Pause protection on that site and test individual filters. |
| Watch video | QuietLeaf looks for visible skip controls and can shorten certain separate, buffered ad clips. Disable seeking if playback is affected. |
| Understand the toolbar number | The badge counts network actions on the current page, including tracker blocks. |

## Try it locally

1. Download and extract the release ZIP above. Keep the extracted folder in a permanent location.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`.
4. Pin QuietLeaf and open a new page. Unpacked installations need manual updates.

For a source checkout, load [extension/](extension/) directly. No package manager or compilation is required.

## Playback limits

Some streaming services deliver ads and shows in the same stream. QuietLeaf can miss those ads. In isolated testing, YouTube returned a playback error after about 45–51 seconds with and without the extension. The cause remains unresolved.

## Contribute

Run `python tools/check.py` with Python 3.10 or newer. Read [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md) before submitting a report.

[License map](LICENSING.md) · [Brand policy](BRANDING.md) · [Filter notices](extension/NOTICE.txt)

Built by Yash Bhat. Voluntary contributions help fund testing and filter maintenance.
