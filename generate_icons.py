"""Generate PWA icons by creating colored SVG-based PNGs using Python's built-in libraries."""
import os
import struct
import zlib
import shutil

def create_png(size, out_path):
    """Create a simple green icon PNG without external dependencies."""
    # We'll create a simple solid green square PNG
    width = height = size
    
    # Green color (WhatsApp green: #00a884)
    r, g, b = 0, 168, 132
    
    # Create image data (RGBA)
    row_data = bytes([r, g, b, 255] * width)
    
    # Add filter byte (0 = None) before each row
    raw_data = b''
    for _ in range(height):
        raw_data += b'\x00' + row_data
    
    # Compress
    compressed = zlib.compress(raw_data, 9)
    
    def chunk(chunk_type, data):
        c = chunk_type + data
        crc = zlib.crc32(c) & 0xffffffff
        return struct.pack('>I', len(data)) + c + struct.pack('>I', crc)
    
    # PNG signature
    sig = b'\x89PNG\r\n\x1a\n'
    
    # IHDR
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    ihdr = chunk(b'IHDR', ihdr_data)
    
    # IDAT
    idat = chunk(b'IDAT', compressed)
    
    # IEND
    iend = chunk(b'IEND', b'')
    
    with open(out_path, 'wb') as f:
        f.write(sig + ihdr + idat + iend)
    print(f"Created: {out_path}")

# Output directory
icons_dir = os.path.join(os.path.dirname(__file__), 'icons')
os.makedirs(icons_dir, exist_ok=True)

sizes = [72, 96, 128, 144, 152, 192, 384, 512]

# Try to use the generated image if Pillow is available
src_image = r'C:\Users\asus\.gemini\antigravity\brain\33994497-211c-4295-901d-97ae26851f40\chatapp_icon_1773827537968.png'

try:
    from PIL import Image
    img = Image.open(src_image)
    for size in sizes:
        out = os.path.join(icons_dir, f'icon-{size}x{size}.png')
        resized = img.resize((size, size), Image.LANCZOS)
        resized.save(out, 'PNG')
        print(f'✓ icon-{size}x{size}.png (from source image)')
    print('All icons generated from source image!')
except Exception as e:
    print(f'Pillow not available or source image missing: {e}')
    print('Generating plain green icons...')
    for size in sizes:
        out = os.path.join(icons_dir, f'icon-{size}x{size}.png')
        create_png(size, out)
    print('All plain icons generated!')
