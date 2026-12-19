"""Read-only selection. No tag, release or registry operations."""
from io import BytesIO
import json
import re
import sys
import tarfile
from zipfile import ZipFile

from http_package import REPO, digest, require


def select(request, run, jobs, artifacts, download):
    version = request["version"]
    require(re.fullmatch(r"(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}", version), "version")
    require(re.fullmatch("[a-f0-9]{40}", request["sha"]), "commit")
    require(run["repository"]["full_name"] == REPO and
            run["path"] == ".github/workflows/ci.yml", "workflow")
    require(run["event"] == "push" and run["head_branch"] == "main", "origin")
    require(run["status"] == "completed" and run["head_sha"] == request["sha"]
            and str(run["id"]) == request["run"]
            and str(run["run_attempt"]) == request["attempt"], "revision or attempt")
    checks = [job for job in jobs if job["name"] == "Verify monorepo"]
    require(len(checks) == 1 and checks[0]["conclusion"] == "success", "verification")
    steps = {step["name"]: step["conclusion"] for step in checks[0]["steps"]}
    for name in ("Lint, format and typecheck", "Build workspace", "Run workspace tests",
                 "Test Shell with federated React and Vue", "Verify distributable HTTP client",
                 "Upload HTTP client", "Record HTTP artifact"):
        require(steps.get(name) == "success", name)
    matches = [item for item in artifacts if item["name"] == "bank-http-client"]
    require(len(matches) == 1, "missing or ambiguous artifact")
    item = matches[0]
    require(not item["expired"] and str(item["id"]) == request["artifact"], "expired or wrong ID")
    data = download(item["id"])
    require(item["digest"] == "sha256:" + digest(data)
            and digest(data) == request["container"].removeprefix("sha256:"), "container digest")
    filename = f"bank-http-client-{version}.tgz"
    with ZipFile(BytesIO(data)) as archive:
        require(sorted(archive.namelist()) == [filename, "manifest.json"], "inventory")
        manifest = json.loads(archive.read("manifest.json"))
        package = archive.read(filename)
    require(digest(package) == request["sha256"], "tarball digest")
    expected = {k: request[k] for k in ("run", "attempt", "sha", "version", "sha256")}
    expected.update(repository=REPO, name="@bank/http-client", file=filename, size=len(package))
    require(manifest == expected, "provenance")
    with tarfile.open(fileobj=BytesIO(package), mode="r:gz") as tar:
        metadata = json.load(tar.extractfile("package/package.json"))
        require(metadata["name"] == manifest["name"] and metadata["version"] == version,
                "package identity")
        has_history = "package/CHANGELOG.md" in tar.getnames()
    return dict(manifest, tag=f"http-client-v{version}", artifact=item["id"],
                container=item["digest"], changelog=has_history, mode="simulation")


def check_promotion(record, controls):
    # Model future gates only. This module has no write client.
    for key in ("integrated_008", "examples", "consistent_version", "protected_environment",
                "immutable", "credentials_approved", "tag_approved", "release_approved"):
        require(controls.get(key) is True, key)
    require(record["changelog"], "missing changelog")
    require(controls.get("approved") == [record[k] for k in ("version", "sha", "sha256")],
            "approval mismatch")
    require(not controls.get("busy"), "version in progress")
    if controls.get("published") == record:
        return "read-only"
    require(not any(controls.get(k) for k in ("tag", "draft", "published")), "already exists")
    return "simulation"


if __name__ == "__main__":
    import os
    import subprocess

    def read(endpoint):
        return subprocess.check_output(["gh", "api", "--method", "GET",
                                        f"repos/{REPO}/actions/{endpoint}"])

    inputs = json.loads(os.environ["INPUTS"])
    for key in ("run", "attempt", "artifact"):
        require(re.fullmatch("[1-9][0-9]*", inputs[key]), key)
    base = "runs/" + inputs["run"]
    run = json.loads(read(base))
    jobs = json.loads(read(base + "/attempts/" + inputs["attempt"] + "/jobs?per_page=100"))
    artifacts = json.loads(read(base + "/artifacts?per_page=100"))
    for result, key in ((jobs, "jobs"), (artifacts, "artifacts")):
        require(result["total_count"] == len(result[key]), "incomplete " + key)
    selected = select(inputs, run, jobs["jobs"], artifacts["artifacts"],
                      lambda identifier: read(f"artifacts/{identifier}/zip"))
    print(json.dumps(selected, indent=2))
    print("Selection only. Publication is disabled.", file=sys.stderr)
