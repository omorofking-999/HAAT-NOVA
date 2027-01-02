/* =====================================
   HAATNOVA - NODE.JS SERVER
   Render Web Service
===================================== */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 10000;
const ROOT = __dirname;

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".webp": "image/webp",
    ".woff2": "font/woff2"
};

const server = http.createServer((req, res) => {
    let requestedPath = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname
    );

    if (requestedPath === "/") {
        const indexFile = path.join(ROOT, "index.html");
        const hnIndexFile = path.join(ROOT, "hnindex.html");
        requestedPath = fs.existsSync(indexFile)
            ? "/index.html"
            : "/hnindex.html";
    }

    let filePath = path.join(ROOT, requestedPath);

    if (!filePath.startsWith(ROOT)) {
        res.writeHead(403);
        return res.end("Forbidden");
    }

    // If /index.html requested but missing, fall back to hnindex.html
    if (
        requestedPath === "/index.html" &&
        !fs.existsSync(filePath)
    ) {
        const hnIndexFile = path.join(ROOT, "hnindex.html");
        if (fs.existsSync(hnIndexFile)) {
            filePath = hnIndexFile;
        }
    }

    fs.readFile(filePath, (error, data) => {
        if (error) {
            // SPA fallback for unknown routes (avoid 404 on non-file paths)
            const hasExtension = path.extname(requestedPath) !== "";
            if (!hasExtension) {
                const fallback = path.join(ROOT, "hnindex.html");
                if (fs.existsSync(fallback)) {
                    res.writeHead(200, {
                        "Content-Type": "text/html; charset=utf-8"
                    });
                    return res.end(fs.readFileSync(fallback));
                }
            }

            res.writeHead(404, {
                "Content-Type": "text/plain; charset=utf-8"
            });
            return res.end("404 - Page Not Found");
        }

        const contentType =
            mimeTypes[path.extname(filePath).toLowerCase()] ||
            "application/octet-stream";

        res.writeHead(200, {
            "Content-Type": contentType,
            "X-Content-Type-Options": "nosniff"
        });

        res.end(data);
    });
});

server.listen(PORT, "0.0.0.0", () => {
    console.log("================================");
    console.log("       HAATNOVA SERVER");
    console.log("================================");
    console.log("Server running on port:", PORT);
});
