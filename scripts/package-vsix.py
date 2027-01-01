"""Build a reproducible local-install VSIX without fetching build dependencies."""

import argparse
import json
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
UI = ROOT / "vscode"


def manifest(package):
    document = ET.Element("PackageManifest", {
        "Version": "2.0.0", "xmlns": "http://schemas.microsoft.com/developer/vsx-schema/2011"
    })
    meta = ET.SubElement(document, "Metadata")
    ET.SubElement(meta, "Identity", Id=package["name"], Publisher=package["publisher"],
                  Language="en-US", Version=package["version"])
    ET.SubElement(meta, "DisplayName").text = package["displayName"]
    ET.SubElement(meta, "Description", {"xml:space": "preserve"}).text = package["description"]
    ET.SubElement(meta, "Tags").text = ",".join(package["keywords"])
    ET.SubElement(meta, "Categories").text = ",".join(package["categories"])
    ET.SubElement(meta, "GalleryFlags").text = "Public"
    properties = ET.SubElement(meta, "Properties")
    for key, value in {
        "Engine": package["engines"]["vscode"], "ExtensionKind": ",".join(package["extensionKind"]),
        "ExecutesCode": "true", "ExtensionDependencies": "", "ExtensionPack": "",
        "LocalizedLanguages": "ru"
    }.items():
        ET.SubElement(properties, "Property", Id="Microsoft.VisualStudio.Code." + key, Value=value)
    ET.SubElement(meta, "License").text = "extension/LICENSE.txt"
    ET.SubElement(ET.SubElement(document, "Installation"), "InstallationTarget",
                  Id="Microsoft.VisualStudio.Code")
    ET.SubElement(document, "Dependencies")
    assets = ET.SubElement(document, "Assets")
    for kind, path in {
        "Code.Manifest": "package.json",
        "Services.Content.Details": "README.md",
        "Services.Content.License": "LICENSE.txt"
    }.items():
        ET.SubElement(assets, "Asset", Type="Microsoft.VisualStudio." + kind,
                      Path="extension/" + path, Addressable="true")
    return ET.tostring(document, encoding="utf-8", xml_declaration=True)


def content_types():
    types = ET.Element("Types", xmlns="http://schemas.openxmlformats.org/package/2006/content-types")
    for suffix, mime in {
        "json": "application/json", "vsixmanifest": "text/xml", "md": "text/markdown",
        "txt": "text/plain", "py": "text/plain", "cjs": "application/javascript", "mjs": "application/javascript"
    }.items():
        ET.SubElement(types, "Default", Extension=suffix, ContentType=mime)
    return ET.tostring(types, encoding="utf-8", xml_declaration=True)


def build(output):
    package = json.loads((UI / "package.json").read_text(encoding="utf-8"))
    files = {name: UI / name for name in [
        "README.md", "package.json", "package.nls.json", "package.nls.ru.json",
        "l10n/bundle.l10n.ru.json", "extension.cjs"
    ]}
    files["devcore.mjs"] = ROOT / "devcore.mjs"
    files["LICENSE.txt"] = ROOT / "LICENSE"
    for name in ("syntax.py","nominal.py","systems.py","powershell.py"):
        files["lib/"+name] = ROOT / "lib" / name
    for module in (ROOT / "lib").glob("*.mjs"):
        if not module.name.startswith("."):
            files["lib/" + module.name] = module
    parts = {
        "[Content_Types].xml": content_types(),
        "extension.vsixmanifest": manifest(package),
    }
    for name, file in files.items():
        if file.resolve() != file or not file.is_file():
            raise ValueError(f"Missing file or link in extension payload: {name}")
        parts["extension/" + name] = file.read_bytes().replace(b"\r\n", b"\n")
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w") as archive:
        for name, data in sorted(parts.items()):
            # Stored timestamps are fixed by ZipInfo, including on Windows.
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".vsix":
        parser.error("Choose an output path ending in .vsix")
    build(args.output)
