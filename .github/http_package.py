"""Validate the actual pnpm archive, then record the bytes tested by CI."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile

ROOT = Path("packages/http-client")
MODULES = ("index", "errors", "resource", "transport")
REPO = "jitrodriguez/bank-frontend-platform"


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inspect(path, root=ROOT):
    package = json.loads((root / "package.json").read_text())
    version = package["version"]
    require(package["name"] == "@bank/http-client" and
            path.name == f"bank-http-client-{version}.tgz", "package identity")
    require(package["type"] == "module" and package["types"] == "./dist/index.d.ts"
            and package["exports"] == {".": {"types": "./dist/index.d.ts",
                                             "import": "./dist/index.js"}}, "entry points")
    require(package["license"] == "MIT" and package["description"] and
            package["repository"] == {"type": "git", "url": f"git+https://github.com/{REPO}.git",
                                      "directory": str(ROOT)}, "metadata")
    require(not any(package.get(k) for k in ("dependencies", "peerDependencies",
                                             "optionalDependencies")), "runtime dependency")
    expected = {"README.md", "LICENSE", "package.json"}
    if (root / "CHANGELOG.md").exists() or "CHANGELOG.md" in package["files"] or not version.startswith("0."):
        expected.add("CHANGELOG.md")
    expected.update(f"dist/{name}.{ext}" for name in MODULES for ext in ("js", "d.ts"))
    # pnpm strips prepack. Other differences from the source manifest are unexpected.
    package["scripts"].pop("prepack", None)
    with tarfile.open(path, "r:gz") as archive:
        for entry in archive:
            name = entry.name.removeprefix("package/")
            require(entry.isfile() and entry.name.startswith("package/") and
                    name in expected, f"unexpected entry: {entry.name}")
            expected.remove(name)
            data = archive.extractfile(entry).read()
            require(not re.search(rb"-----BEGIN [^\n]*PRIVATE KEY-----|gh[pousr]_[\w]{36,}|npm_\w{36}", data),
                    f"possible credential in {name}")
            if name == "package.json":
                require(json.loads(data) == package, "manifest mismatch")
            else:
                require(data == (root / name).read_bytes(), f"content mismatch: {name}")
    require(not expected, f"missing: {sorted(expected)}")
    return version


def verify(path):
    before = digest(path.read_bytes())
    version = inspect(path)
    subprocess.run(["bash", ".github/verify-package.sh", str(path.resolve())], check=True)
    require(before == digest(path.read_bytes()), "archive changed during verification")
    return dict(name="@bank/http-client", version=version, file=path.name,
                size=path.stat().st_size, sha256=before)


def pack():
    folder = Path(os.environ["RUNNER_TEMP"]) / "http-package"
    folder.mkdir()
    subprocess.run(["pnpm", "--filter", "@bank/http-client", "pack",
                    "--pack-destination", str(folder)], check=True)
    path, = folder.iterdir()
    record = verify(path)
    if os.environ.get("GITHUB_ACTIONS") == "true":
        sha = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
        require(sha == os.environ["GITHUB_SHA"], "checkout mismatch")
        record.update(repository=os.environ["GITHUB_REPOSITORY"], sha=sha,
                      run=os.environ["GITHUB_RUN_ID"], attempt=os.environ["GITHUB_RUN_ATTEMPT"])
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print("### HTTP package\n\n    " + json.dumps(record), file=summary)
    print(json.dumps(record))
    (folder / "manifest.json").write_text(json.dumps(record, indent=2) + "\n")


if __name__ == "__main__":
    if len(sys.argv) == 1:
        pack()
    else:
        path, = sys.argv[1:]
        print(json.dumps(verify(Path(path))))
