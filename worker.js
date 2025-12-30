export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. LOG PANELİ (domain.com/panel)
    if (url.pathname === "/panel") {
      return new Response(getHtmlPanel(), {
        headers: { "content-type": "text/html;charset=UTF-8" },
      });
    }

    // 2. LOG VERİLERİNİ ÇEKME (Panel için API)
    if (url.pathname === "/get-logs") {
      const logs = await env.ROBLOX_LOGS.get("logs") || "[]";
      return new Response(logs, { headers: { "Content-Type": "application/json" } });
    }

    // 3. ROBLOX PROXY (domain.com/api/...)
    if (url.pathname.startsWith("/api/")) {
      const targetPath = url.pathname.replace("/api/", "");
      // Örnek olarak users api'sini kullanıyoruz, istersen bunu dinamik yapabiliriz
      const robloxUrl = `https://users.roblox.com/${targetPath}${url.search}`;

      try {
        const response = await fetch(robloxUrl, {
          method: request.method,
          headers: request.headers
        });

        // Log Kaydı Yap
        await saveLog(env, targetPath, request.method, response.status);

        return response;
      } catch (err) {
        return new Response("Proxy Hatasi: " + err.message, { status: 500 });
      }
    }

    return new Response("Sistem Aktif. Loglar icin /panel adresine gidin.", { status: 200 });
  }
};

// --- YARDIMCI FONKSİYONLAR ---

async function saveLog(env, path, method, status) {
  let logs = JSON.parse(await env.ROBLOX_LOGS.get("logs") || "[]");
  const newLog = {
    time: new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }),
    path: path,
    method: method,
    status: status
  };
  logs.unshift(newLog); // Yeni logu başa ekle
  await env.ROBLOX_LOGS.put("logs", JSON.stringify(logs.slice(0, 50))); // Son 50 logu tut
}

function getHtmlPanel() {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <title>Roblox API Logs</title>
    <meta charset="UTF-8">
    <style>
      body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #f8fafc; padding: 40px; }
      .container { max-width: 1000px; margin: auto; background: #1e293b; padding: 20px; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.5); }
      h1 { color: #38bdf8; border-bottom: 2px solid #334155; padding-bottom: 10px; }
      table { width: 100%; border-collapse: collapse; margin-top: 20px; }
      th, td { padding: 12px; text-align: left; border-bottom: 1px solid #334155; }
      th { background: #334155; color: #38bdf8; }
      .status-200 { color: #4ade80; font-weight: bold; }
      .status-error { color: #f87171; font-weight: bold; }
    </style>
  </head>
  <body>
    <div class="container">
      <h1>Roblox İstek Logları</h1>
      <table id="logTable">
        <thead>
          <tr>
            <th>Zaman</th>
            <th>İstek Yolu</th>
            <th>Metot</th>
            <th>Durum</th>
          </tr>
        </thead>
        <tbody id="logBody"></tbody>
      </table>
    </div>
    <script>
      async function updateLogs() {
        const r = await fetch('/get-logs');
        const logs = await r.json();
        document.getElementById('logBody').innerHTML = logs.map(l => \`
          <tr>
            <td>\${l.time}</td>
            <td>\${l.path}</td>
            <td>\${l.method}</td>
            <td class="\${l.status == 200 ? 'status-200' : 'status-error'}">\${l.status}</td>
          </tr>
        \`).join('');
      }
      setInterval(updateLogs, 2000);
      updateLogs();
    </script>
  </body>
  </html>`;
}