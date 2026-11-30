#!/usr/bin/env python3
"""Serve the preview dashboard and resolve DESIGN.md paths for this checkout."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
from urllib.parse import urlsplit

DASHBOARD = Path(__file__).resolve().parent
DESIGNS = DASHBOARD.parent / "design-md"


def get_catalog():
    items = []
    for folder in sorted((DASHBOARD / "previews").iterdir()):
        if not folder.is_dir():
            continue
        path = DESIGNS / folder.name / "DESIGN.md"
        if not all(file.is_file() for file in (
            folder / "preview.html", folder / "preview-dark.html", path
        )):
            raise ValueError(f"Incomplete design: {folder.name}")
        items.append({"slug": folder.name, "path": str(path)})
    return items


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        port = self.server.server_port
        if self.headers.get("Host") not in {f"127.0.0.1:{port}", f"localhost:{port}"}:
            self.send_error(403, "Use the local dashboard address")
            return None
        if urlsplit(self.path).path == "/catalog.json":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(self.server.catalog)))
            self.end_headers()
            return BytesIO(self.server.catalog)
        return super().send_head()


def make_server(port):
    catalog = json.dumps(get_catalog()).encode("utf-8")
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=DASHBOARD))
    server.catalog = catalog
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with make_server(args.port) as server:
        print(f"Design Archive: http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
