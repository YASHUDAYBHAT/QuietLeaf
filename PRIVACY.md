# Privacy in 9.5.0

QuietLeaf requests access to HTTP and HTTPS pages to apply filters and inspect page elements, links and media state. Chromium maintains the toolbar counter.

Settings, exceptions and statistics use browser storage. Optional features can store video positions and site preferences locally. Treat exports and diagnostic reports as private.

- Optional filter updates contact easylist.to. The server receives normal connection data including your IP address.
- Optional SponsorBlock lookups send a short prefix of a hashed video ID to sponsor.ajay.app. The service may infer which video you are watching.
- Optional cleanup uses the browsing-data permission.
- The support link opens Buy Me a Coffee under its own privacy terms.

Local diagnostic variants and Store builds have different permissions. Check the manifest for your version.
