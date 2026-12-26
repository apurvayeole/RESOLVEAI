const pool = require('./db');
const { answerQuestion } = require('./rag');

// Usage: node answerTest.js "Can I pay with Bitcoin?"
answerQuestion(process.argv[2])
  .then((result) => console.log(result))
  .catch((error) => {
    console.error('Answer test failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
