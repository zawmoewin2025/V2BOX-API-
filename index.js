
// Hysteria-only API
app.get("/hysteria", async (req, res) => {
  try {
    if (!JWT_SECRET) {
      return res.status(500).json({
        error: "JWT_SECRET is not configured"
      });
    }

    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ")
      ? auth.slice(7)
      : "";

    if (!token) {
      return res.status(401).json({
        error: "Authorization required"
      });
    }

    jwt.verify(token, JWT_SECRET);

    const url =
      "https://api.github.com/repos/zawmoewin2025/V2BOX-API-/contents/NekoBox.json?ref=main";

    const response = await fetch(url, {
      headers: {
        "Accept": "application/vnd.github+json",
        "User-Agent": "V2BOX-API"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      return res.status(502).json({
        error: "GitHub request failed",
        status: response.status
      });
    }

    const file = await response.json();

    if (file.encoding !== "base64" || !file.content) {
      return res.status(502).json({
        error: "Invalid GitHub file response"
      });
    }

    const content = Buffer.from(
      file.content.replace(/\s/g, ""),
      "base64"
    ).toString("utf8");

    const data = JSON.parse(content);

    const configs = (data.outbounds || []).filter(item =>
      item.protocol === "hysteria" ||
      item.protocol === "hysteria2" ||
      item.type === "hysteria" ||
      item.type === "hysteria2"
    );

    if (!configs.length) {
      return res.status(404).json({
        error: "No Hysteria config found"
      });
    }

    return res.json({
      name: data.remarks || data.name || "Hysteria",
      configs
    });

  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError"
    ) {
      return res.status(401).json({
        error: "Invalid or expired token"
      });
    }

    console.error("Hysteria API error:", error.message);

    return res.status(500).json({
      error: "Hysteria service failed"
    });
  }
});
