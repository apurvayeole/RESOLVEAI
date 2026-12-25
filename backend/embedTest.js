require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({});

const texts = [
  'I want my money back',
  'What is your refund policy?',
  'How do I change my profile picture?',
];

// dot(a, b) / (length(a) * length(b))
function cosine(a, b) {
  let dot = 0;
  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    sumA += a[i] * a[i];
    sumB += b[i] * b[i];
  }
  return dot / (Math.sqrt(sumA) * Math.sqrt(sumB));
}

async function main() {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: texts,
    config: { outputDimensionality: 768 }
  });

  // One vector (array of numbers) per text, in the same order
  const [v1, v2, v3] = response.embeddings.map((e) => e.values);

  console.log('Dimensions:', v1.length);
  console.log('First 5 numbers:', v1.slice(0, 5));
  console.log('Text 1 vs text 2:', cosine(v1, v2));
  console.log('Text 1 vs text 3:', cosine(v1, v3));
}

main().catch((error) => {
  console.error('Embedding test failed:', error);
  process.exitCode = 1;
});
