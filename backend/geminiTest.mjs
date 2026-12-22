import 'dotenv/config';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});

const interaction = await ai.interactions.create({
  model: "gemini-helium",
  input: "Explain how AI works in a few words",
});
console.log(interaction.output_text);