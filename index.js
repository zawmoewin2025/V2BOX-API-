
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

app.get("/subscription", async (req, res) => {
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

    res.json(data);

  } catch (error) {
    if (error.name === "TokenExpiredError" ||
        error.name === "JsonWebTokenError") {
      return res.status(401).json({
        error: "Invalid or expired token"
      });
    }

    console.error("Subscription error:", error.message);

    res.status(500).json({
      error: "Subscription service failed"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`V2BOX API listening on port ${PORT}`);
});
