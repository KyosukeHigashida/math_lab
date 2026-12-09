from pathlib import PurePosixPath
import sys
import tarfile

with tarfile.open(sys.argv[1], "r:") as archive:
    for member in archive.getmembers():
        path = PurePosixPath(member.name)
        if (path.is_absolute() or ".." in path.parts
                or not (member.isdir() or member.isfile())
                or path.name in {"_worker.js", "_routes.json", "_redirects", "_headers"}):
            raise SystemExit(f"Unsupported static asset: {member.name!r}")
    archive.extractall(sys.argv[2], filter="data")
