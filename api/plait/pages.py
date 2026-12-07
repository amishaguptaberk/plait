"""Render one page of a stored document as an image."""

import struct
import zlib

import pypdfium2 as pdfium

from plait.extraction.pdf_text import _PDFIUM_LOCK

RENDER_SCALE = 2


def _chunk(kind: bytes, payload: bytes) -> bytes:
    body = kind + payload
    return struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


def encode_png(raw: bytes, width: int, height: int, stride: int, channels: int, bgr: bool) -> bytes:
    """Minimal PNG writer (8-bit gray, RGB or RGBA) so no imaging library is needed."""
    color_type = {1: 0, 3: 2, 4: 6}[channels]
    rows = bytearray()
    for y in range(height):
        row = bytes(raw[y * stride : y * stride + width * channels])
        if bgr and channels >= 3:
            px = bytearray(row)
            px[0::channels], px[2::channels] = row[2::channels], row[0::channels]
            row = bytes(px)
        rows += b"\x00" + row
    header = struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", header)
        + _chunk(b"IDAT", zlib.compress(bytes(rows), 6))
        + _chunk(b"IEND", b"")
    )


def render_pdf_page(data: bytes, page_number: int) -> bytes | None:
    """PNG bytes of a 1-based page, or None if the page does not exist or cannot be rendered."""
    with _PDFIUM_LOCK:
        try:
            pdf = pdfium.PdfDocument(data)
        except Exception:
            return None
        try:
            if not 1 <= page_number <= len(pdf):
                return None
            page = pdf[page_number - 1]
            try:
                bitmap = page.render(scale=RENDER_SCALE)
                try:
                    channels = bitmap.n_channels
                    return encode_png(
                        bytes(bitmap.buffer), bitmap.width, bitmap.height, bitmap.stride, channels,
                        bgr=not bitmap.rev_byteorder,
                    )
                finally:
                    bitmap.close()
            finally:
                page.close()
        except Exception:
            return None
        finally:
            pdf.close()
