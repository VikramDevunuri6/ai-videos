import http.server, functools, sys
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204); self.end_headers()
d = sys.argv[1]
http.server.ThreadingHTTPServer(("127.0.0.1", 8765), functools.partial(H, directory=d)).serve_forever()
