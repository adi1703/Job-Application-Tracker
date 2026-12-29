import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');
const app = express();
app.use(cors(), express.json());
const User = mongoose.model('User', new mongoose.Schema({ email: { type: String, unique: true, required: true }, password: String }));

app.post('/api/auth/:mode', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || password.length < 6) return res.status(400).json({ error: 'Email and 6+ character password required' });
  let user = await User.findOne({ email });
  if (req.params.mode === 'register') {
    if (user) return res.status(409).json({ error: 'Email already registered' });
    user = await User.create({ email, password: await bcrypt.hash(password, 10) });
  } else if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json({ token: jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' }) });
});

app.use('/api', (req, res, next) => {
  try {
    req.userId = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET).id;
    next();
  } catch { res.status(401).json({ error: 'Please log in again' }); }
});

const Job = mongoose.model('Job', new mongoose.Schema({ user: String, company: { type: String, required: true }, role: { type: String, required: true }, status: { type: String, enum: ['Applied', 'Interview', 'Offer', 'Rejected'], default: 'Applied' } }, { timestamps: true }));
app.get('/api/jobs', async (req, res) => res.json(await Job.find({ user: req.userId }).sort('-createdAt')));
app.post('/api/jobs', async (req, res) => { const { company, role, status } = req.body; res.json(await Job.create({ company, role, status, user: req.userId })); });
app.put('/api/jobs/:id', async (req, res) => res.json(await Job.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { status: req.body.status }, { new: true, runValidators: true })));
app.delete('/api/jobs/:id', async (req, res) => { await Job.deleteOne({ _id: req.params.id, user: req.userId }); res.json({ ok: true }); });

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));
await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log('API on port ' + PORT));
