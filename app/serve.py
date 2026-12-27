"""Serves this folder. Address: HOST and PORT, or 127.0.0.1 and 3260.
Browsers must ask before they use a stored copy, and get a short 304 answer when nothing changed."""
import gzip
import io
import os
from email.utils import formatdate
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))

PACKED = {}


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 30

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def send_head(self):
        # Models and scripts become 3 to 4 times smaller. The small copy is made once for each version of a file.
        path = self.translate_path(self.path)
        if not path.endswith(('.glb', '.wasm', '.js', '.json', '.html')) or 'gzip' not in self.headers.get('Accept-Encoding', '') or not os.path.isfile(path):
            return super().send_head()
        when = os.stat(path).st_mtime
        stamp = formatdate(int(when), usegmt=True)
        same = self.headers.get('If-Modified-Since') == stamp
        if not same and (path not in PACKED or PACKED[path][0] != when):
            with open(path, 'rb') as f:
                PACKED[path] = when, gzip.compress(f.read(), 6)
        self.send_response(304 if same else 200)
        self.send_header('Last-Modified', stamp)
        self.send_header('Vary', 'Accept-Encoding')
        if not same:
            self.send_header('Content-Type', self.guess_type(path))
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(PACKED[path][1])))
        self.end_headers()
        return None if same else io.BytesIO(PACKED[path][1])

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *a):
        pass


ThreadingHTTPServer((os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', 3260))), partial(Handler, directory=HERE)).serve_forever()
