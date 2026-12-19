const express = require('express');

const app = express();

app.use(express.json());

// In-memory tickets array
let tickets = [];

// POST API - Create a ticket
app.post('/tickets', (req, res) => {
    const { title, description } = req.body;

    // Check if title is missing
    if (!title) {
        return res.status(400).json({
            message: "Title is required"
        });
    }

    // Create ticket
    const ticket = {
        id: tickets.length + 1,
        title: title,
        description: description,
        status: "open"
    };

    // Add ticket to array
    tickets.push(ticket);

    // Send response
    res.status(201).json(ticket);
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
app.get('/tickets', (req, res) => {
    res.status(200).json(tickets);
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