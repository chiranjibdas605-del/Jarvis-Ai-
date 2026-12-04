
require("dotenv").config();

const express = require("express");
const OpenAI = require("openai");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Frontend files
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

// Free Wikipedia search
async function searchWikipedia(query) {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    format: "json",
    srlimit: "5"
  });

  const response = await fetch(
    "https://en.wikipedia.org/w/api.php?" + params,
    {
      headers: {
        "User-Agent": "JarvisAI/1.0 (personal assistant)"
      }
    }
  );

  if (!response.ok) {
    throw new Error("Search service unavailable");
  }

  const data = await response.json();

  return (data.query?.search || []).map(item => ({
    title: item.title,
    snippet: item.snippet.replace(/<[^>]*>/g, ""),
    url: "https://en.wikipedia.org/wiki/" +
      encodeURIComponent(item.title.replace(/ /g, "_"))
  }));
}

// Search API
app.get("/api/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query || query.length > 150) {
      return res.status(400).json({
        error: "Enter a valid search query."
      });
    }

    const results = await searchWikipedia(query);

    res.json({ results });
  } catch (error) {
    console.error("Search error:", error.message);

    res.status(503).json({
      error: "Free search is temporarily unavailable."
    });
  }
});

// AI chat API
app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "AI API key is not configured."
      });
    }

    const message = req.body.message;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4000
    ) {
      return res.status(400).json({
        error: "Please enter a valid message."
      });
    }

    let searchContext = "";

    // Search Wikipedia when the user requests current information
    const wantsSearch =
      /\b(search|latest|today|current|news|internet|online|recent)\b/i
        .test(message);

    if (wantsSearch) {
      try {
        const results = await searchWikipedia(message);

        if (results.length) {
          searchContext =
            "\n\nSearch results from Wikipedia:\n" +
            results.map((item, index) =>
              `${index + 1}. ${item.title}\n` +
              `${item.snippet}\n${item.url}`
            ).join("\n\n");
        }
      } catch (error) {
        console.error("Search unavailable:", error.message);
      }
    }

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      instructions:
        "You are JARVIS, a friendly personal AI assistant. " +
        "Understand Hindi, English and Assamese. " +
        "Answer clearly and naturally. " +
        "Never invent current facts. " +
        "If search results are provided, use them carefully " +
        "and mention when information may be incomplete. " +
        "If no search results are available, be honest.",
      input: [
  ...(Array.isArray(req.body.history)
    ? req.body.history
        .filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        )
        .slice(-10)
    : []),
  {
    role: "user",
    content: message.trim() + searchContext
  }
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

app.listen(PORT, "0.0.0.0", () => {
  console.log("JARVIS server running on port " + PORT);
});

