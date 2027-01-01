# Licensing and attribution

Copyright Yash Bhat and QuietLeaf contributors. Original QuietLeaf software and
documentation in this repository are offered under GPL-3.0-only. See [LICENSE](LICENSE).
The [brand policy](BRANDING.md) covers identification of official builds.

## Third-party data

The following applies where the corresponding files are present. Preserve the
notices and license texts with redistributions. The upstream projects do not
endorse QuietLeaf.

| Component | Source and terms |
| --- | --- |
| filters.json and threat.json | HaGeZi Multi LIGHT and TIF mini, GPLv3. Original lists are included alongside the converted JSON. [Source](https://github.com/hagezi/dns-blocklists) |
| easylist.json and easyprivacy.json | The EasyList authors. These adapted data files retain [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), including the selected YouTube paths in the EasyList subset. |
| fortress.json and sites.json | Filter selections and selectors from EasyList, EasyPrivacy, IndianList and Fanboy's Annoyance List under the [GPLv3 option](https://easylist.to/pages/licence.html), plus [AdGuard Base and Annoyances](https://github.com/AdguardTeam/AdguardFilters) under GPLv3. |

See extension/NOTICE.txt for applicable versions, source URLs and transformations.
The filters directory contains archived inputs and conversion scripts for
the corresponding releases. The Python scripts preserve historical build
steps and expect the earlier sources in sibling directories. They are not
required to run the extension. SponsorBlock is an optional external service.
