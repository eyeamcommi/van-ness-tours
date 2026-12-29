#!/usr/bin/env python3
"""Local static server for the Van Ness tours site."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import os

ROOT = Path(__file__).resolve().parent
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "4173"))
JPG_CACHE = "public, max-age=604800"


class TourHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if self._redirect_tour_slash():
            return
        super().do_GET()

    def do_HEAD(self):
        if self._redirect_tour_slash():
            return
        super().do_HEAD()

    def _redirect_tour_slash(self):
        path = urlsplit(self.path).path
        if path in ("/1004", "/601"):
            query = urlsplit(self.path).query
            location = path + "/" + (("?" + query) if query else "")
            self.send_response(302)
            self.send_header("Location", location)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return True
        return False

    def end_headers(self):
        path = unquote(urlsplit(self.path).path).lower()
        if path.endswith(".jpg") or path.endswith(".jpeg"):
            self.send_header("Cache-Control", JPG_CACHE)
        super().end_headers()

    def log_message(self, format, *args):
        print("[%s] %s" % (self.log_date_time_string(), format % args))


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), TourHandler)
    print(f"Serving {ROOT} at http://{HOST}:{PORT}/", flush=True)
    server.serve_forever()
