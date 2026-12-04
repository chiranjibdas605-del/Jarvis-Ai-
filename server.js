
require("dotenv").config();

const express = require("express");
const path = require("path");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(client)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        error: "AI key is not configured on the server."
      });
    }

    const message =
      typeof req.body.message === "string"
        ? req.body.message.trim()
        : "";

    if (!message) {
      return res.status(400).json({ error: "Message is empty." });
    }

    const history = Array.isArray(req.body.history)
      ? req.body.history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-10)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 4000)
          }))
      : [];

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      instructions:
        "You are JARVIS, a friendly personal AI assistant. " +
        "Understand Hindi, English and Assamese. " +
        "Reply in the language the user uses. " +
        "Be helpful, natural and clear. " +
        "Do not claim to have live internet access. " +
        "If you are unsure about current information, say so.",
      input: [
        ...history,
        { role: "user", content: message }
      ]
    });

    res.json({
      reply: response.output_text || "I could not generate a reply."
    });

  } catch (error) {
    console.error("AI error:", error.message);

    res.status(500).json({
      error: "AI service error. Please try again."
    });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const query =
      typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (!query) {
      return res.status(400).json({ error: "Search term is empty." });
    }

    const url =
      "https://en.wikipedia.org/w/api.php?action=query&generator=search" +
      "&gsrsearch=" + encodeURIComponent(query) +
      "&gsrlimit=5&prop=extracts&exintro=1&explaintext=1" +
      "&exsentences=2&format=json";

    const response = await fetch(url);

    if (!response.ok) throw new Error("Wikipedia is unavailable.");

    const data = await response.json();
    const pages = Object.values(data.query?.pages || {});

    const results = pages.map(page => ({
      title: page.title,
      snippet: page.extract || "Open the article to read more.",
      url: "https://en.wikipedia.org/?curid=" + page.pageid
    }));

    res.json({ results });

  } catch (error) {
    console.error("Search error:", error.message);

    res.status(500).json({
      error: "Wikipedia search is temporarily unavailable."
    });
  }
});

app.listen(PORT, () => {
  console.log("JARVIS AI running on port " + PORT);
});
