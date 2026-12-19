"""Run against the exact tarball produced by CI. All GitHub data is synthetic."""
from io import BytesIO
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from zipfile import ZipFile

from http_package import REPO, digest, inspect
from http_selection import check_promotion, select


class PackageTests(unittest.TestCase):
    def setUp(self):
        self.request = dict(version=inspect(path), run="51", attempt="2", sha="a" * 40,
                            sha256=digest(path.read_bytes()), artifact="42")
        self.run = dict(repository=dict(full_name=REPO), path=".github/workflows/ci.yml",
                        head_branch="main", event="push", status="completed", id=51,
                        run_attempt=2, head_sha=self.request["sha"])
        names = ["Lint, format and typecheck", "Build workspace", "Run workspace tests",
                 "Test Shell with federated React and Vue", "Verify distributable HTTP client",
                 "Upload HTTP client", "Record HTTP artifact"]
        self.job = dict(name="Verify monorepo", conclusion="success",
                        steps=[dict(name=n, conclusion="success") for n in names])
        self.item = dict(id=42, name="bank-http-client", expired=False)
        self.bundle()

    def bundle(self, **changes):
        manifest = {k: v for k, v in self.request.items() if k not in ("artifact", "container")}
        manifest.update(repository=REPO, name="@bank/http-client", file=path.name,
                        size=path.stat().st_size)
        manifest.update(changes)
        buffer = BytesIO()
        with ZipFile(buffer, "w") as archive:
            archive.writestr("manifest.json", json.dumps(manifest))
            archive.write(path, path.name)
        self.data = buffer.getvalue()
        self.request["container"] = digest(self.data)
        self.item["digest"] = "sha256:" + digest(self.data)

    def download(self, identifier):
        self.assertEqual(identifier, 42)
        return self.data

    def selection(self, **changes):
        return select(dict(self.request, **changes), self.run, [self.job],
                      [self.item], self.download)

    def test_identity(self):
        record = self.selection()
        self.assertEqual(record["tag"], "http-client-v" + self.request["version"])
        self.assertEqual(record["sha"], self.run["head_sha"])
        self.assertEqual(record["sha256"], digest(path.read_bytes()))

    def test_wrong_source(self):
        for key, value in dict(repository=dict(full_name="other/repo"), event="pull_request",
                               head_branch="topic", path="other.yml", status="in_progress",
                               head_sha="b" * 40, run_attempt=1, id=50).items():
            with self.subTest(key=key), self.assertRaises(ValueError):
                select(self.request, dict(self.run, **{key: value}), [self.job],
                       [self.item], self.download)
        self.job["conclusion"] = "failure"
        with self.assertRaisesRegex(ValueError, "verification"):
            self.selection()
        self.job["conclusion"] = "success"
        self.job["steps"][0]["conclusion"] = "skipped"
        with self.assertRaisesRegex(ValueError, "Lint"):
            self.selection()

    def test_artifact(self):
        for items in ([], [self.item, self.item], [dict(self.item, expired=True)]):
            with self.subTest(items=items), self.assertRaises(ValueError):
                select(self.request, self.run, [self.job], items, self.download)
        for key in ("artifact", "container", "sha256", "version"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.selection(**{key: "9.9.9"})
        self.data += b"changed"
        with self.assertRaisesRegex(ValueError, "container"):
            self.selection()
        self.bundle(sha="b" * 40)
        with self.assertRaisesRegex(ValueError, "provenance"):
            self.selection()

    def test_promotion_simulation(self):
        record = self.selection()
        controls = dict(integrated_008=True, examples=True, consistent_version=True,
                        protected_environment=True, immutable=True, credentials_approved=True,
                        tag_approved=True, release_approved=True)
        approval = [record[k] for k in ("version", "sha", "sha256")]
        if not record["changelog"]:
            with self.assertRaisesRegex(ValueError, "changelog"):
                check_promotion(record, dict(controls, approved=approval))
        simulated = dict(record, changelog=True)
        for key in controls:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                check_promotion(simulated, dict(controls, approved=approval, **{key: False}))
        with self.assertRaisesRegex(ValueError, "approval"):
            check_promotion(simulated, dict(controls, approved=approval[:-1]))
        controls["approved"] = approval
        self.assertEqual(check_promotion(simulated, controls), "simulation")
        for key in ("busy", "tag", "draft", "published"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_promotion(simulated, dict(controls, **{key: "another revision"}))
        self.assertEqual(check_promotion(simulated, dict(controls, published=simulated)),
                         "read-only")

    def test_invalid_archives(self):
        for defect in ("missing", "duplicate", "link", "stale", "credential", "manifest",
                       "test", "script", "traversal", "extra"):
            with self.subTest(defect=defect), tempfile.TemporaryDirectory() as folder:
                copy = Path(folder) / path.name
                with tarfile.open(path) as source, tarfile.open(copy, "w:gz") as target:
                    for entry in source:
                        data = source.extractfile(entry).read()
                        if entry.name == "package/package.json" and defect == "manifest":
                            data = b"{}"
                        if entry.name == "package/README.md":
                            if defect == "missing":
                                continue
                            if defect == "duplicate":
                                target.addfile(entry, BytesIO(data))
                            if defect == "link":
                                entry.type = tarfile.SYMTYPE
                                data = b""
                            if defect == "credential":
                                data = b"npm_" + b"x" * 36
                            if defect == "stale":
                                data = b"outdated"
                            entry.name = {"test": "package/test/a.ts", "script": "package/scripts/x",
                                          "traversal": "package/../x", "extra": "package/dist/old.js"
                                          }.get(defect, entry.name)
                        entry.size = len(data)
                        target.addfile(entry, BytesIO(data))
                with self.assertRaises(ValueError):
                    inspect(copy)


if __name__ == "__main__":
    path = Path(sys.argv.pop())
    unittest.main(verbosity=2)
