export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/photos") {
      const bucket = env.PHOTOS;
      if (!bucket) return new Response("Almacenamiento no configurado", { status: 503 });

      const secret = env.ADMIN_SECRET;
      const auth = Boolean(secret) &&
        request.headers.get("Authorization") === `Bearer ${secret}`;

      if (request.method === "POST") {
        if (request.headers.get("content-type") !== "image/jpeg") {
          return new Response("Formato inválido", { status: 400 });
        }
        const body = await request.arrayBuffer();
        if (body.byteLength > 5_000_000) {
          return new Response("Foto demasiado grande", { status: 413 });
        }
        await bucket.put(`${crypto.randomUUID()}.jpg`, body, {
          httpMetadata: { contentType: "image/jpeg" }
        });
        return new Response("OK");
      }

      if (request.method !== "GET") {
        return new Response("Método no permitido", {
          status: 405,
          headers: { Allow: "GET, POST" }
        });
      }

      if (!auth) return new Response("No autorizado", { status: 401 });

      if (url.searchParams.has("key")) {
        const key = url.searchParams.get("key");
        if (!/^[0-9a-f-]+\.jpg$/.test(key || "")) {
          return new Response("Inválido", { status: 400 });
        }
        const object = await bucket.get(key);
        return object
          ? new Response(object.body, {
              headers: {
                "Content-Type": "image/jpeg",
                "Cache-Control": "private, no-store"
              }
            })
          : new Response("No encontrado", { status: 404 });
      }

      const photos = [];
      let cursor;
      do {
        const page = await bucket.list({ cursor });
        photos.push(...page.objects.map(object => ({ key: object.key })));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor && photos.length < 1000);

      return Response.json(photos.slice(0, 1000), {
        headers: { "Cache-Control": "no-store" }
      });
    }

    // All non-API requests are served from the site's static files.
    return env.ASSETS.fetch(request);
  }
};
