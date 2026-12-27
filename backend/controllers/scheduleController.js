// backend/controllers/scheduleController.js
const Show = require('../models/show');

// ---------- utils ----------
function toMinutes(hhmm = '') {
  const [h, m] = String(hhmm).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function getLocalParts(tz = 'America/Los_Angeles') {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23', // midnight is 00, not 24
  }).formatToParts(now);
  return parts.reduce((acc, p) => ((acc[p.type] = p.value), acc), {});
}

const WEEKDAY = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
const WEEKNAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ---------- /api/schedule/weekly ----------
exports.weekly = async (_req, res) => {
  try {
    const shows = await Show.find().lean();
    const byDay = Array.from({ length: 7 }, () => []);
    for (const s of shows) {
      const sch = s.schedule || {};
      if (sch.dayOfWeek == null) continue;
      byDay[sch.dayOfWeek].push({
        _id: s._id,
        title: s.title,
        slug: s.slug,
        hosts: s.hosts || [],
        coverImageUrl: s.coverImageUrl || null,
        startTime: sch.startTime,
        endTime: sch.endTime,
        timezone: sch.timezone || 'America/Los_Angeles',
      });
    }
    res.json({
      week: WEEKNAMES.map((name, i) => ({
        dayIndex: i,
        dayName: name,
        shows: byDay[i].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'weekly failed' });
  }
};

// ---------- /api/schedule/now-playing?tz=America/Los_Angeles ----------
exports.nowPlaying = async (req, res) => {
  try {
    const tz = req.query.tz || 'America/Los_Angeles';
    const parts = getLocalParts(tz);
    const dayIndex = WEEKDAY[parts.weekday];
    const nowMin = toMinutes(`${parts.hour}:${parts.minute}`);

    const candidates = await Show.find({ 'schedule.dayOfWeek': dayIndex }).lean();
    let onNow = null;
    for (const s of candidates) {
      const sch = s.schedule || {};
      const start = toMinutes(sch.startTime);
      const end = toMinutes(sch.endTime);
      if (start == null || end == null) continue;
      // same-day only (extend later for overnight)
      if (nowMin >= start && nowMin < end) {
        onNow = {
          showId: s._id,
          title: s.title,
          slug: s.slug,
          hosts: s.hosts || [],
          startedAt: sch.startTime,
          endsAt: sch.endTime,
          timezone: sch.timezone || tz,
        };
        break;
      }
    }

    res.json({
      tz,
      now: { weekday: parts.weekday, time: `${parts.hour}:${parts.minute}` },
      onAir: onNow,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'now-playing failed' });
  }
};

// ---------- /api/schedule/today ----------
exports.today = async (req, res) => {
  try {
    const tz = req.query.tz || 'America/Los_Angeles';
    const parts = getLocalParts(tz);
    const dayIndex = WEEKDAY[parts.weekday];

    const shows = await Show.find({ 'schedule.dayOfWeek': dayIndex }).lean();
    const sorted = shows
      .map((s) => ({
        _id: s._id,
        title: s.title,
        slug: s.slug,
        hosts: s.hosts || [],
        startTime: s.schedule?.startTime,
        endTime: s.schedule?.endTime,
        timezone: s.schedule?.timezone || tz,
      }))
      .filter((s) => toMinutes(s.startTime) != null)
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

    res.json({ tz, dayIndex, dayName: parts.weekday, shows: sorted });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'today failed' });
  }
};

// ---------- /api/schedule/up-next ----------
exports.upNext = async (req, res) => {
  try {
    const tz = req.query.tz || 'America/Los_Angeles';
    const parts = getLocalParts(tz);
    const dayIndex = WEEKDAY[parts.weekday];
    const nowMin = toMinutes(`${parts.hour}:${parts.minute}`);

    const candidates = await Show.find({ 'schedule.dayOfWeek': dayIndex }).lean();
    const upcoming = candidates
      .map((s) => ({
        _id: s._id,
        title: s.title,
        slug: s.slug,
        hosts: s.hosts || [],
        startTime: s.schedule?.startTime,
        endTime: s.schedule?.endTime,
        timezone: s.schedule?.timezone || tz,
      }))
      .filter((s) => toMinutes(s.startTime) != null && toMinutes(s.startTime) > nowMin)
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

    res.json({
      tz,
      now: { weekday: parts.weekday, time: `${parts.hour}:${parts.minute}` },
      upNext: upcoming[0] || null,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'up-next failed' });
  }
};
