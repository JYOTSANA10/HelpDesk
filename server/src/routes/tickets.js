const router = require('express').Router();
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { authenticate, allow } = require('../middleware/auth');

router.use(authenticate);
const populate = (query) => query.populate('createdBy', 'name email role').populate('assignedTo', 'name email role').populate('comments.author', 'name role');

router.get('/', async (req, res, next) => {
  try {
    const filter = req.user.role === 'employee' ? { createdBy: req.user._id } : {};
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.priority && req.query.priority !== 'all') filter.priority = req.query.priority;
    if (req.query.search) filter.title = { $regex: String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 8));
    const [tickets, total] = await Promise.all([
      populate(Ticket.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit)),
      Ticket.countDocuments(filter),
    ]);
    res.json({ tickets, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) { next(error); }
});

router.post('/', allow('employee', 'admin', 'agent'), async (req, res, next) => {
  try {
    const { title, description, priority = 'medium' } = req.body;
    if (!title?.trim() || !description?.trim()) return res.status(400).json({ message: 'Title and description are required.' });
    const ticket = await Ticket.create({ title, description, priority, createdBy: req.user._id });
    res.status(201).json(await populate(Ticket.findById(ticket._id)));
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const ticket = await populate(Ticket.findById(req.params.id));
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (req.user.role === 'employee' && String(ticket.createdBy._id) !== String(req.user._id)) return res.status(403).json({ message: 'You cannot view this ticket.' });
    res.json(ticket);
  } catch (error) { next(error); }
});

router.patch('/:id', allow('admin', 'agent'), async (req, res, next) => {
  try {
    const changes = {};
    if (req.body.status && ['open', 'in-progress', 'resolved', 'closed'].includes(req.body.status)) changes.status = req.body.status;
    if (req.body.priority && ['low', 'medium', 'high', 'urgent'].includes(req.body.priority)) changes.priority = req.body.priority;
    if ('assignedTo' in req.body) {
      if (req.body.assignedTo) {
        const assignee = await User.findOne({ _id: req.body.assignedTo, role: { $in: ['agent', 'admin'] } });
        if (!assignee) return res.status(400).json({ message: 'Choose a valid support agent.' });
      }
      changes.assignedTo = req.body.assignedTo || null;
    }
    const ticket = await populate(Ticket.findByIdAndUpdate(req.params.id, changes, { new: true, runValidators: true }));
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    res.json(ticket);
  } catch (error) { next(error); }
});

router.post('/:id/comments', async (req, res, next) => {
  try {
    const body = String(req.body.body || '').trim();
    if (!body) return res.status(400).json({ message: 'Write a message before sending.' });
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (req.user.role === 'employee' && String(ticket.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'You cannot comment on this ticket.' });
    ticket.comments.push({ body, author: req.user._id });
    await ticket.save();
    res.json(await populate(Ticket.findById(ticket._id)));
  } catch (error) { next(error); }
});

module.exports = router;
