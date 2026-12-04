
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

// GEMINI AI CHAT
app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured on the server."
      });
    }

    const message = String(req.body.message || "").trim();

    if (!message) {
      return res.status(400).json({
        error: "Message is empty."
      });
    }

    const history = Array.isArray(req.body.history)
      ? req.body.history.slice(-10)
      : [];

    const contents = history
      .filter(item =>
        item &&
        typeof item.content === "string" &&
        item.content.trim()
      )
      .map(item => ({
        role: item.role === "user" ? "user" : "model",
        parts: [{ text: item.content.slice(0, 4000) }]
      }));

    contents.push({
      role: "user",
      parts: [{ text: message.slice(0, 4000) }]
    });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are JARVIS, a helpful, friendly AI assistant. Give clear, useful answers. Reply in the language used by the user."
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1000
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed."
      });
    }

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!answer) {
      return res.status(502).json({
        error: "Gemini returned an empty response."
      });
    }

    res.json({ reply: answer });

  } catch (error) {
    console.error("Chat server error:", error);
    res.status(500).json({
      error: "Server error: " + error.message
    });
  }
});

// WIKIPEDIA SEARCH
app.get("/api/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.json({ results: [] });
    }

    const url =
      "https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
      encodeURIComponent(query) +
      "&gsrlimit=5&prop=extracts&exintro=1&explaintext=1&format=json";

    const response = await fetch(url);
    const data = await response.json();

    const pages = Object.values(data.query?.pages || {});

    res.json({
      results: pages.map(page => ({
        title: page.title,
        extract: page.extract || "",
        url: "https://en.wikipedia.org/?curid=" + page.pageid
      }))
    });

  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({
      error: "Search failed."
    });
  }
});

app.listen(PORT, () => {
  console.log("JARVIS AI server running on port " + PORT);
});

