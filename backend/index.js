const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bcrypt = require('bcrypt');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: 'http://localhost:5173' } });

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

const pool = require('./db');
const { summarizeTicket, suggestReply, categorizeTicket, CATEGORIES } = require('./ai');
const { answerQuestion } = require('./rag');
const jwt = require('jsonwebtoken');


function authenticate(req, res, next) {
    const header = req.headers.authorization;

    // Check whether token exists
    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Token required'
        });
    }

    // Extract token
    const token = header.split(' ')[1];

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);

        req.user = payload;

        next();

    } catch (error) {
        return res.status(401).json({
            message: 'Invalid or expired token'
        });
    }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
}

// POST API - Create a ticket


app.post('/tickets', authenticate, async (req, res) => {
    try {
        let { title, description } = req.body;

        // Get customer ID from authenticated user
        const customerId = req.user.id;

        // Validate title
        if (typeof title !== 'string' || title.trim() === '') {
            return res.status(400).json({
                message: 'Title is required'
            });
        }

        title = title.trim();

        const result = await pool.query(
            `INSERT INTO tickets (title, description, customer_id)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [title, description, customerId]
        );

        io.to('agents').emit('ticket:created', result.rows[0]);

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error('Error creating ticket:', error);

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


app.get('/tickets/:id', authenticate, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid ticket ID'
            });
        }

        const result = await pool.query(
            'SELECT * FROM tickets WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: 'Ticket not found'
            });
        }

        const ticket = result.rows[0];

        // Check ticket ownership
        if (
            req.user.role === 'customer' &&
            ticket.customer_id !== req.user.id
        ) {
            return res.status(404).json({
                message: 'Ticket not found'
            });
        }

        res.json(ticket);

    } catch (error) {
        console.error('Error fetching ticket:', error);

        res.status(500).json({
            message: 'Something went wrong while fetching the ticket'
        });
    }
});



app.get('/tickets', authenticate, async (req, res) => {
    try {
        let result;

        if (req.user.role === 'customer') {
            // Customer sees only their own tickets
            result = await pool.query(
                'SELECT * FROM tickets WHERE customer_id = $1 ORDER BY id DESC',
                [req.user.id]
            );
        } else {
            // Agents and admins see all tickets
            result = await pool.query(
                'SELECT * FROM tickets ORDER BY id DESC'
            );
        }

        res.json(result.rows);

    } catch (error) {
        console.error('Error fetching tickets:', error);

        res.status(500).json({
            message: 'Something went wrong while fetching tickets'
        });
    }
});


app.patch('/tickets/:id/status', authenticate,requireRole('agent', 'admin'),async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body || {};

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
        const updated = result.rows[0];

        // Tell all staff, and the customer who owns this ticket
        io.to('agents').emit('ticket:updated', updated);
        io.to('user:' + updated.customer_id).emit('ticket:updated', updated);

        res.json(updated);

    } catch (error) {
        console.error('Error updating ticket:', error);

        res.status(500).json({
            message: 'Something went wrong while updating the ticket'
        });
    }
});

// POST API - AI summary of a ticket (agents and admins only)
app.post('/tickets/:id/summary', authenticate, requireRole('agent', 'admin'), async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid ticket ID' });
    }

    let ticket;
    try {
        const result = await pool.query(
            'SELECT title, description FROM tickets WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Ticket not found' });
        }

        ticket = result.rows[0];
    } catch (error) {
        console.error('Error loading ticket for summary:', error);
        return res.status(500).json({ message: 'Something went wrong while loading the ticket' });
    }

    try {
        const summary = await summarizeTicket(ticket.title, ticket.description);
        res.json({ summary });
    } catch (error) {
        console.error('Gemini summary failed:', error);
        res.status(502).json({ message: 'AI service failed to summarize the ticket, please try again later' });
    }
});

// POST API - AI draft reply for a ticket (agents and admins only)
app.post('/tickets/:id/suggest-reply', authenticate, requireRole('agent', 'admin'), async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid ticket ID' });
    }

    let ticket;
    try {
        const result = await pool.query(
            'SELECT title, description FROM tickets WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Ticket not found' });
        }

        ticket = result.rows[0];
    } catch (error) {
        console.error('Error loading ticket for reply:', error);
        return res.status(500).json({ message: 'Something went wrong while loading the ticket' });
    }

    try {
        const reply = await suggestReply(ticket.title, ticket.description);
        res.json({ reply });
    } catch (error) {
        console.error('Gemini reply failed:', error);
        res.status(502).json({ message: 'AI service failed to suggest a reply, please try again later' });
    }
});

// POST API - AI category for a ticket (agents and admins only)
app.post('/tickets/:id/categorize', authenticate, requireRole('agent', 'admin'), async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid ticket ID' });
    }

    let ticket;
    try {
        const result = await pool.query(
            'SELECT title, description FROM tickets WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Ticket not found' });
        }

        ticket = result.rows[0];
    } catch (error) {
        console.error('Error loading ticket for category:', error);
        return res.status(500).json({ message: 'Something went wrong while loading the ticket' });
    }

    try {
        const answer = await categorizeTicket(ticket.title, ticket.description);

        // Never trust the AI's answer: clean it, then check it against our list
        const cleaned = answer.trim().toLowerCase();
        const category = CATEGORIES.includes(cleaned) ? cleaned : 'other';

        res.json({ category });
    } catch (error) {
        console.error('Gemini categorize failed:', error);
        res.status(502).json({ message: 'AI service failed to categorize the ticket, please try again later' });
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
        email = email.trim().toLowerCase();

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

app.post('/auth/login', async (req, res) => {
    try {
        let { email, password } = req.body;

        // Validate input
        if (
            typeof email !== 'string' || email.trim() === '' ||
            typeof password !== 'string' || password.trim() === ''
        ) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        email = email.trim().toLowerCase();

        // Find user by email
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        // Check if user exists
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const user = result.rows[0];

        // Compare entered password with stored hash
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        // Login successful
        const token = jwt.sign(
  { id: user.id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '1h' }
);
res.status(200).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });

    } catch (error) {
        console.error('Login error:', error);

        res.status(500).json({
            message: 'Something went wrong during login'
        });
    }
});

 app.post('/ask', authenticate, async(req, res) => {
    try{
    const{question} = req.body || {};
    if (typeof question !== 'string' || question.trim() === '') {
            return res.status(400).json({ message: 'Question is required' });
        }
    
    const result = await answerQuestion(question.trim());
    res.json(result);
    }catch(error){
        console.error('Ask failed:', error);
        res.status(502).json({ message: 'AI service failed to answer, please try again later' });
    }
  })
// Start server
const port = 3000;
app.get('/',(req,res) => {
    res.send("ResolveAI server is running!");
});

// Runs once per connection attempt, before 'connection' fires
io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error('no token'));
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = payload;
        next();
    } catch (error) {
        next(new Error('bad token'));
    }
});

io.on('connection', (socket) => {
    console.log('connected', socket.id, 'user', socket.user.id, socket.user.role);

    // Staff share one room; each customer gets a private room
    const isStaff = ['agent', 'admin'].includes(socket.user.role);
    const room = isStaff ? 'agents' : 'user:' + socket.user.id;

    socket.join(room);
    console.log('joined room', room);

    socket.on('disconnect', () => console.log('disconnected', socket.id));
});

server.listen(port, () => {
    console.log(`Server is running on port : ${port} http://localhost:3000`);
});
