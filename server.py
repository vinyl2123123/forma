# Локальный сервер для проверки приложения на компьютере.
# Запуск:  python server.py   → открыть http://127.0.0.1:8080
# Остановка: Ctrl+C
# Отличие от обычного «python -m http.server»: браузер не запоминает старые
# версии файлов, поэтому после каждой правки сразу видно новое.
import http.server, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

print("Приложение: http://127.0.0.1:8080  (остановить — Ctrl+C)")
http.server.ThreadingHTTPServer(("127.0.0.1", 8080), NoCache).serve_forever()
