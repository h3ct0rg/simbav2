"""
Receptor local para grabar videos del juego.
El navegador renderiza cada frame con el motor del juego y lo envía aquí por POST:
  POST /frame?clip=<nombre>&i=<n>   cuerpo: data URL JPEG  -> videos/frames/<nombre>/<n>.jpg
  POST /audio?clip=<nombre>         cuerpo: data URL WAV   -> videos/frames/<nombre>/audio.wav
  POST /done                        termina el servidor
Solo escucha en 127.0.0.1.

    python videos/tools/receiver.py
"""
import base64, http.server, os, sys, urllib.parse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frames")


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):  # silencioso
        pass

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_POST(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        if u.path in ("/frame", "/audio"):
            clip = q["clip"][0]
            d = os.path.join(ROOT, clip); os.makedirs(d, exist_ok=True)
            name = f"{int(q['i'][0]):04d}.jpg" if u.path == "/frame" else "audio.wav"
            open(os.path.join(d, name), "wb").write(base64.b64decode(body.split(",", 1)[1]))
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")
        if u.path == "/done":
            print("listo", flush=True); sys.exit(0)


print("receptor en http://127.0.0.1:8766", flush=True)
http.server.HTTPServer(("127.0.0.1", 8766), H).serve_forever()
