require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const MODEL = 'gemini-helium';

// Reads GEMINI_API_KEY from the environment
const ai = new GoogleGenAI({});

async function summarizeTicket(title, description) {
  const interaction = await ai.interactions.create({
    model: MODEL,
    input:
      'Summarize this support ticket in 2-3 sentences for a support agent.\n\n' +
      'Title: ' + title + '\n' +
      'Description: ' + description,
  });
  return interaction.output_text;
}

module.exports = { summarizeTicket };
