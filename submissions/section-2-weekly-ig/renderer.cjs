const http = require('node:http');
const sharp = require('sharp');

// Private Compose service. The workflow makes the SVG from an escaped headline.
function createRenderer() {
  return http.createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/png' || req.headers['content-type']?.split(';')[0] !== 'image/svg+xml') {
      res.writeHead(404).end();
      return;
    }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 64 * 1024) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const input = Buffer.concat(chunks);
      const image = sharp(input,{limitInputPixels:1080 * 1350});
      const meta = await image.metadata();
      if (meta.format !== 'svg' || meta.width !== 1080 || meta.height !== 1350) {
        res.writeHead(422).end();
        return;
      }
      const png = await image.png().toBuffer();
      res.writeHead(200,{'Content-Type':'image/png','Content-Length':png.length}).end(png);
    } catch {
      res.writeHead(422).end('Unable to render this cover');
    }
  });
}

module.exports = {createRenderer};
if (require.main === module) createRenderer().listen(8080,'0.0.0.0');
