import json
from datetime import date
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit, parse_qs
import engine

WEB = engine.DATA.parent.parent / "web"


class Handler(BaseHTTPRequestHandler):
    def reply(self, value, status=200, mime="application/json"):
        body = value if isinstance(value, bytes) else json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/api/dashboard":
            q = parse_qs(url.query)
            days = q.get("days", ["14"])[0]
            if days not in ("7", "14", "30", "60"):
                return self.reply({"error": "Invalid period"}, 400)
            return self.reply(engine.summary(int(days), q.get("exam")==["1"],
                                             q.get("holiday")==["1"]))
        files = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
                 "/style.css": ("style.css", "text/css"), "/logs.csv": (engine.DATA, "text/csv")}
        if url.path not in files:
            return self.reply({}, 404)
        name, mime = files[url.path]
        self.reply((WEB / name).read_bytes(), mime=mime)

    def do_POST(self):
        if self.path != "/api/log" or self.headers.get_content_type() != "application/json":
            return self.reply({"error": "Use POST /api/log with JSON"}, 400)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096:
                raise ValueError("Invalid payload size")
            record = json.loads(self.rfile.read(size))
            if not isinstance(record, dict):
                raise ValueError("JSON object required")
            engine.append(record)
        except (KeyError, ValueError, TypeError, RecursionError) as error:
            return self.reply({"error": str(error)}, 400)
        self.reply({"saved": True}, 201)


if __name__ == "__main__":
    if not engine.DATA.exists():
        engine.generate(date.today())
    print("CanteenWise running at http://127.0.0.1:8000", flush=True)
    HTTPServer(("127.0.0.1", 8000), Handler).serve_forever()

