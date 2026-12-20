const express = require('express');

const app = express();

app.use(express.json());

// In-memory tickets array
let tickets = [];
const pool = require('./db');

// POST API - Create a ticket

app.post('/tickets', async (req, res) => {
    try {
        let { title, description, customer_id } = req.body;

        // Validate title
        if (typeof title !== 'string' || title.trim() === '') {
            return res.status(400).json({
                message: 'Title is required'
            });
        }

        title = title.trim();

        // Insert ticket into PostgreSQL
        const result = await pool.query(
            'INSERT INTO tickets (title, description, customer_id) VALUES ($1, $2, $3) RETURNING *',
            [title, description, customer_id]
        );

        res.status(201).json(result.rows[0]);

    } 
catch (error) {
    console.error('Error creating ticket:', error);
    console.log('PostgreSQL error code:', error.code);

    if (error.code === '23503') {
        return res.status(400).json({
            message: 'Invalid customer_id'
        });
    }

    res.status(500).json({
        message: 'Something went wrong while creating the ticket'
    });
}

});


app.get('/tickets/:id', (req, res) => {

    const id = Number(req.params.id);

    const ticket = tickets.find(t => t.id === id);

    if (!ticket) {
        return res.status(404).json({
            message: "Ticket not found"
        });
    }

    res.status(200).json(ticket);
});
// GET API - Get all tickets

app.get('/tickets', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM tickets ORDER BY id'
        );

        res.json(result.rows);

    } catch (error) {
        console.error('Error fetching tickets:', error);

        res.status(500).json({
            message: 'Something went wrong while fetching tickets'
        });
    }
});


app.patch('/tickets/:id/status', (req, res) => {

    const id = Number(req.params.id);

    const ticket = tickets.find(t => t.id === id);

    if (!ticket) {
        return res.status(404).json({
            message: "Ticket not found"
        });
    }

    const { status } = req.body;

    const validStatuses = ["open", "in_progress", "resolved"];

    if (!validStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid status"
        });
    }

    ticket.status = status;

    res.status(200).json(ticket);
});

// Start server
const port = 3000;
app.get('/',(req,res) => {
    res.send("ResolveAI server is running!");
});

app.listen(port, ()=>{
    console.log(`Server is running on port : ${port} http://localhost:3000`)
})