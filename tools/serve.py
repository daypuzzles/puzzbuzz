#!/usr/bin/env python3
"""Local server that behaves like GitHub Pages: real files first, then dir/index.html, else 404.html with a 404 status."""
import http.server, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def send_head(self):
        path = self.translate_path(self.path.split('?')[0].split('#')[0])
        if not (os.path.isfile(path) or (os.path.isdir(path) and os.path.isfile(os.path.join(path, 'index.html')))):
            f = open(os.path.join(ROOT, '404.html'), 'rb'); data = f.read(); f.close()
            self.send_response(404); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(data))); self.end_headers()
            self._data = data; return __import__('io').BytesIO(data)
        return super().send_head()
    def log_message(self, *a): pass
if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8000), H).serve_forever()
