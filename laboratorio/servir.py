#!/usr/bin/env python3
"""Servidor local sin caché: python3 laboratorio/servir.py [puerto]   (0 = uno libre; imprime la dirección)."""
import functools
import http.server
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class SinCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # con los 5 de serie, el navegador pide muchos módulos a la vez y algunos fallan (ERR_CONNECTION_RESET)

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):   # el navegador ha cerrado a medias: no es un fallo
            super().handle_error(request, client_address)


if __name__ == '__main__':
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    with Servidor(('127.0.0.1', puerto), functools.partial(SinCache, directory=RAIZ)) as s:
        print(f'http://127.0.0.1:{s.server_address[1]}/', flush=True)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
