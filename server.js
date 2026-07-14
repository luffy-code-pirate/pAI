// server.js
import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { encode as encodeGPT } from "gpt-tokenizer";

const app = express();
const PORT = 3000;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const CLAUDE_MODEL = "claude-sonnet-5";

app.use(express.json());
app.use(express.static("public")); // serves index.html, style.css, app.js

// ---- Chat endpoint ----
app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      messages
    });
    const textBlock = response.content.find((b) => b.type === "text");
    res.json({
      reply: textBlock?.text || "",
      usage: response.usage
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---- Tokenizer endpoint ----
app.post("/api/tokenize", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.json({ claude: 0, gpt: 0, grok: 0 });
    }

    // Claude: exact count via Anthropic's free count_tokens endpoint
    const claudeResult = await client.messages.countTokens({
      model: CLAUDE_MODEL,
      messages: [{ role: "user", content: text }]
    });

    // GPT: exact count via local tokenizer library (no API call, no cost)
    const gptTokens = encodeGPT(text).length;

    // Grok: xAI has no public tokenizer library, so this is an approximation
    // based on typical BPE tokenizer behavior (~4 characters per token).
    const grokTokens = Math.ceil(text.length / 4);

    res.json({
      claude: claudeResult.input_tokens,
      gpt: gptTokens,
      grok: grokTokens
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});