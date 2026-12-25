require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');
const pool = require('./db');

const ai = new GoogleGenAI({});

const title = 'Refund policy';
const content =
  'Change avatar: You can change your profile picture in Settings under Profile';

async function main() {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: content,
    config: { outputDimensionality: 768 },
  });

  const embedding = response.embeddings[0].values;

  // pgvector expects a string like '[0.1,0.2,...]'
  const result = await pool.query(
    `INSERT INTO kb_chunks (article_title, content, embedding)
     VALUES ($1, $2, $3::vector)
     RETURNING id`,
    [title, content, JSON.stringify(embedding)]
  );

  console.log('Inserted chunk id:', result.rows[0].id);
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
