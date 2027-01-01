"""Offline structural checks for the unpacked extension."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "extension"
manifest = json.loads((root / "manifest.json").read_bytes())
assert manifest["manifest_version"] == 3
files = [manifest["action"]["default_popup"], manifest["background"]["service_worker"],
         manifest["options_page"], *manifest["icons"].values()]
for group in manifest["content_scripts"]:
    files.extend(group.get("js", []) + group.get("css", []))
for name in files:
    assert (root / name).is_file(), name
groups = set()
for entry in manifest["declarative_net_request"]["rule_resources"]:
    assert entry["id"] not in groups
    groups.add(entry["id"])
    rules = json.loads((root / entry["path"]).read_bytes())
    ids = {rule["id"] for rule in rules}
    assert len(ids) == len(rules) and min(ids) > 0, entry["path"]
    assert all("action" in r and "condition" in r for r in rules)
assert not list(root.rglob("*.pem"))
print("QuietLeaf", manifest["version"], len(groups), "rule groups checked")
