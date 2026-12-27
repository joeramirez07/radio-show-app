// backend/controllers/showsController.js
const Show = require('../models/show');
const slugify = require('slugify');

async function uniqueSlug(title) {
  const base = slugify(title, { lower: true, strict: true }) || 'show';
  let slug = base;
  for (let n = 2; await Show.exists({ slug }); n++) slug = `${base}-${n}`;
  return slug;
}

async function createShow(req, res) {
  try {
    const { title, description, hosts = [], coverImageUrl, schedule } = req.body || {};
    if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'Title is required' });
    const slug = await uniqueSlug(title);
    const show = await Show.create({ title: title.trim(), slug, description, hosts, coverImageUrl, schedule });
    res.status(201).json(show);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

async function listShows(_req, res) {
  res.json(await Show.find().sort({ title: 1 }));
}

async function getShowBySlug(req, res) {
  const show = await Show.findOne({ slug: req.params.slug });
  if (!show) return res.status(404).json({ error: 'Not found' });
  res.json(show);
}

async function deleteShow(req, res) {
  try {
    const show = await Show.findByIdAndDelete(req.params.id);
    if (!show) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = { createShow, listShows, getShowBySlug, deleteShow };
