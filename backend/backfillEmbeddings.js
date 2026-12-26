require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');
const pool = require('./db');

const ai = new GoogleGenAI({});

async function main() {
  const { rows } = await pool.query(
    'SELECT id, article_title, content FROM kb_chunks WHERE embedding IS NULL ORDER BY id'
  );
  console.log(`${rows.length} chunk(s) missing embeddings`);

  for (const row of rows) {
    const response = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: row.content,
      config: { outputDimensionality: 768 },
    });
    await pool.query('UPDATE kb_chunks SET embedding = $1::vector WHERE id = $2', [
      JSON.stringify(response.embeddings[0].values),
      row.id,
    ]);
    console.log('Embedded:', row.id, row.article_title);
  }
}

main()
  .catch((error) => {
    console.error('Backfill failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
