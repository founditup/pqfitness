"""Local Expo web preview with the same SPA fallback as the Vercel rewrite."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from functools import partial
preview_root = Path(__file__).resolve().parents[1] / 'dist-motion-check'
class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        route = urlsplit(self.path).path
        if not Path(self.translate_path(route)).exists() and not Path(route).suffix:
            self.path = '/index.html'
        super().do_GET()
ThreadingHTTPServer(('127.0.0.1', 8082), partial(Preview, directory=str(preview_root))).serve_forever()
