require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');
const pool = require('./db');

const ai = new GoogleGenAI({});

const question = 'How long until I get my money back?';

async function main() {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: question,
    config: { outputDimensionality: 768 },
  });

  const embedding = response.embeddings[0].values;

  // <=> is cosine distance: smaller = closer in meaning
  const result = await pool.query(
    `SELECT article_title, embedding <=> $1::vector AS distance
     FROM kb_chunks
     ORDER BY distance
     LIMIT 3`,
    [JSON.stringify(embedding)]
  );

  console.log('Question:', question);
  for (const row of result.rows) {
    console.log(row.article_title, row.distance);
  }
}

main()
  .catch((error) => {
    console.error('Search failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
