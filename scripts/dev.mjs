import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const host = "127.0.0.1";
const port = 3002;
const publicFiles = new Set([
  "/index.html", "/catalogo.html", "/produto.html", "/carrinho.html", "/checkout.html", "/admin.html",
  "/styles.css", "/catalog.css", "/product.css", "/cart.css", "/checkout.css", "/admin.css",
  "/app.js", "/products.js", "/storefront.js", "/catalog.js", "/product.js",
  "/cart-store.js", "/cart-page.js", "/checkout.js", "/checkout-page.js",
  "/admin.js", "/product-data.js", "/order-store.js", "/order-fixtures.js",
]);
const privateDirectories = new Set(["node_modules", "scripts", "docs"]);
const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".gif", "image/gif"],
  [".ico", "image/x-icon"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
  [".ttf", "font/ttf"],
  [".otf", "font/otf"],
]);

function sendText(response, status, message, method) {
  response.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(method === "HEAD" ? undefined : message);
}

function isInsideRoot(filename) {
  const relative = path.relative(root, filename);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isPublicPath(pathname) {
  const segments = pathname.split("/");
  return (
    !segments.some((segment) => segment.startsWith(".") || privateDirectories.has(segment.toLowerCase())) &&
    contentTypes.has(path.extname(pathname).toLowerCase()) &&
    (publicFiles.has(pathname) || pathname.startsWith("/assets/"))
  );
}

const server = createServer(async (request, response) => {
  const method = request.method;
  if (method !== "GET" && method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendText(response, 405, "Método não permitido.", method);
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent((request.url ?? "/").split("?")[0]);
  } catch {
    sendText(response, 400, "Endereço inválido.", method);
    return;
  }

  const segments = pathname.split("/");
  if (
    !pathname.startsWith("/") ||
    pathname.includes("\\") ||
    pathname.includes("\0") ||
    segments.some((segment) => segment.startsWith(".") || segment.includes(":"))
  ) {
    sendText(response, 404, "Arquivo não encontrado.", method);
    return;
  }

  pathname = path.posix.normalize(pathname === "/" ? "/index.html" : pathname);
  const extension = path.extname(pathname).toLowerCase();
  const contentType = contentTypes.get(extension);
  if (!contentType || !isPublicPath(pathname)) {
    sendText(response, 404, "Arquivo não encontrado.", method);
    return;
  }

  try {
    const requestedFile = path.resolve(root, `.${pathname}`);
    if (!isInsideRoot(requestedFile)) {
      sendText(response, 404, "Arquivo não encontrado.", method);
      return;
    }

    // Também impede que um link simbólico em assets aponte para fora do projeto.
    const filename = await realpath(requestedFile);
    const info = await stat(filename);
    const resolvedPublicPath = `/${path.relative(root, filename).split(path.sep).join("/")}`;
    if (!isInsideRoot(filename) || !isPublicPath(resolvedPublicPath) || !info.isFile()) {
      sendText(response, 404, "Arquivo não encontrado.", method);
      return;
    }

    const body = method === "HEAD" ? undefined : await readFile(filename);
    response.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": info.size,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(body);
  } catch (error) {
    const notFound = ["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(error.code);
    sendText(response, notFound ? 404 : 500, notFound ? "Arquivo não encontrado." : "Não foi possível abrir o arquivo.", method);
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`A porta ${port} já está em uso. Feche a prévia anterior da Vitrine antes de iniciar outra.`);
  } else {
    console.error(`Não foi possível iniciar a prévia: ${error.message}`);
  }
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log(`Vitrine disponível em http://${host}:${port}`);
  console.log("Pressione Ctrl+C para encerrar. Recarregue a página após editar os arquivos.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close();
    server.closeIdleConnections();
  });
}
