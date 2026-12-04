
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

// Serve only the frontend files
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

// AI chat endpoint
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

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      instructions:
        "You are JARVIS, a friendly and helpful personal AI assistant. Reply naturally and clearly. Understand Hindi, English and Assamese. Keep answers concise unless more detail is requested.",
      input: message.trim()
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
