"""Extract gameplay data from the supplied standard tree, omitting sprite sheets and proxy groups."""
import json
from pathlib import Path

source = json.loads(Path("instructions/skilltree-export-master/data.json").read_text(encoding="utf8"))
classes = {}
for base in source["classes"][1:]:
    for option in base["ascendancies"]:
        classes[option["id"]] = dict(base=base["name"], name=option["name"],
                                      color=option["flavourTextColour"], text=option["flavourText"])

nodes, groups, pools = [], {}, {}
for node in source["nodes"].values():
    group = source["groups"].get(str(node.get("group")))
    if not group or group.get("isProxy") or node.get("isProxy"):
        continue
    asc = node.get("ascendancyName")
    if asc and asc not in classes:
        continue
    groups[node["group"]] = [group["x"], group["y"]]
    kind = next((name for key, name in [
        ("classStartIndex", "start"), ("isAscendancyStart", "origin"),
        ("isMastery", "mastery"), ("isKeystone", "keystone"),
        ("isMultipleChoiceOption", "choice"), ("isJewelSocket", "socket"), ("isNotable", "notable")
    ] if key in node), "minor")
    if kind == "mastery":
        pools[node["name"]] = node["masteryEffects"]
    nodes.append(dict(id=node["skill"], name=node["name"], type=kind, group=node["group"],
                      orbit=node["orbit"], index=node["orbitIndex"], asc=asc,
                      stats=node["stats"], links=list(map(int, node["out"])),
                      **({"outer": True} if "expansionJewel" in node else {})))

data = dict(classes=classes, groups=groups, nodes=nodes, pools=pools,
            radii=source["constants"]["orbitRadii"], counts=source["constants"]["skillsPerOrbit"])
Path("src/data/treeExport.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf8")
