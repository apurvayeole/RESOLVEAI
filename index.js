const express = require('express');
const bcrypt = require('bcrypt');
const app = express();

app.use(express.json());

const pool = require('./db');

// POST API - Create a ticket

app.post('/tickets', async (req, res) => {
    try {
        let { title, description, customer_id } = req.body;
        if(!Number.isInteger(customer_id)){
            return res.status(400).json({
                message: 'Customer_id is invalid'
            });
        }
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



app.get('/tickets/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        // Validate ticket ID
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid ticket ID'
            });
        }

        const result = await pool.query(
            'SELECT * FROM tickets WHERE id = $1',
            [id]
        );

        // Check whether ticket exists
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Ticket not found'
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error('Error fetching ticket:', error);

        if (error.code === '22P02') {
            return res.status(400).json({
                message: 'Invalid ticket ID'
            });
        }

        res.status(500).json({
            message: 'Something went wrong while fetching the ticket'
        });
    }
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



app.patch('/tickets/:id/status', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body;

        // Validate ticket ID
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid ticket ID'
            });
        }

        // Validate status
        const validStatuses = ['open', 'in_progress', 'resolved'];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: 'Invalid status'
            });
        }

        const result = await pool.query(
            'UPDATE tickets SET status = $1 WHERE id = $2 RETURNING *',
            [status, id]
        );

        // Check whether ticket exists
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Ticket not found'
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error('Error updating ticket:', error);

        res.status(500).json({
            message: 'Something went wrong while updating the ticket'
        });
    }
});


app.post('/auth/register', async (req, res) => {
    try {
        let { name, email, password } = req.body;

        // Validate input
        if (
            typeof name !== 'string' || name.trim() === '' ||
            typeof email !== 'string' || email.trim() === '' ||
            typeof password !== 'string' || password.trim() === ''
        ) {
            return res.status(400).json({
                message: 'Name, email and password are required'
            });
        }

        name = name.trim();
        email = email.trim();

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Insert user into PostgreSQL
        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, name, email, role`,
            [name, email, passwordHash]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error('Registration error:', error);

        // Handle duplicate email
        if (error.code === '23505') {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        res.status(500).json({
            message: 'Something went wrong during registration'
        });
    }
});


// Start server
const port = 3000;
app.get('/',(req,res) => {
    res.send("ResolveAI server is running!");
});

app.listen(port, ()=>{
    console.log(`Server is running on port : ${port} http://localhost:3000`)
})