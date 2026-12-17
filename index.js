
import express from "express";
import jwt from "jsonwebtoken";

const app = express();

app.use(express.json({ limit: "1mb" }));

const {
  LOGIN_USERNAME,
  LOGIN_PASSWORD,
  JWT_SECRET
} = process.env;

const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.json({
    app: "V2BOX API",
    status: "online"
  });
});

// LOGIN
app.post("/login", (req, res) => {
  if (!LOGIN_USERNAME || !LOGIN_PASSWORD || !JWT_SECRET) {
    return res.status(500).json({
      error: "Server secrets are not configured"
    });
  }

  const { username, password } = req.body || {};

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username !== LOGIN_USERNAME ||
    password !== LOGIN_PASSWORD
  ) {
    return res.status(401).json({
      error: "Invalid username or password"
    });
  }

  const token = jwt.sign(
    { username },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  res.json({
    success: true,
    token,
    expires_in: 3600
  });
});

// GITHUB JSON FETCH
async function getGitHubConfig() {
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
    throw new Error(`GitHub request failed: ${response.status}`);
  }

  const file = await response.json();

  if (file.encoding !== "base64" || !file.content) {
    throw new Error("Invalid GitHub file response");
  }

  const content = Buffer.from(
    file.content.replace(/\s/g, ""),
    "base64"
  ).toString("utf8");

  return JSON.parse(content);
}

// JWT AUTHENTICATION
function authenticate(req, res, next) {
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

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired token"
    });
  }
}

// SUBSCRIPTION API
app.get("/subscription", authenticate, async (req, res) => {
  try {
    const data = await getGitHubConfig();
    return res.json(data);
  } catch (error) {
    console.error("Subscription error:", error.message);

    return res.status(502).json({
      error: "Subscription service failed"
    });
  }
});

// HYSTERIA CONFIG API
app.get("/hysteria", authenticate, async (req, res) => {
  try {
    const data = await getGitHubConfig();

    const configs = (data.outbounds || []).filter(item =>
      item.protocol === "hysteria" ||
      item.protocol === "hysteria2" ||
      item.type === "hysteria" ||
      item.type === "hysteria2"
    );

    if (configs.length === 0) {
      return res.status(404).json({
        error: "No Hysteria config found"
      });
    }

    return res.json({
      name: data.remarks || data.name || "Hysteria",
      configs
    });

  } catch (error) {
    console.error("Hysteria API error:", error.message);

    return res.status(502).json({
      error: "Hysteria service failed"
    });
  }
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
  console.log(`V2BOX API listening on port ${PORT}`);
});
