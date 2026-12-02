const router = require('express').Router();
const User = require('../models/User');
const { authenticate, allow } = require('../middleware/auth');

router.get('/', authenticate, allow('admin'), async (req, res, next) => {
  try {
    const users = await User.find().select('name email role').sort({ name: 1 });
    res.json(users);
  } catch (error) { next(error); }
});

router.patch('/:id/role', authenticate, allow('admin'), async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['admin', 'agent', 'employee'].includes(role)) return res.status(400).json({ message: 'Choose a valid role.' });
    if (String(req.user._id) === req.params.id) return res.status(400).json({ message: 'You cannot change your own role.' });
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }).select('name email role');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(user);
  } catch (error) { next(error); }
});

module.exports = router;
