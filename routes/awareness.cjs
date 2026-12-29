const express = require('express');
const router = express.Router();
const { query, text } = require('./helpers.cjs');

// GET /api/awareness
router.get('/', async (req, res, next) => {
  try {
    const articles = await query(
      `SELECT
         disease_id AS id,
         disease_id,
         disease_name AS title,
         prevention_tips AS description,
         admin_id,
         publish_date,
         link
       FROM Disease_awareness_prevention
       ORDER BY publish_date DESC, disease_id DESC`
    );

    res.status(200).json(articles);
  } catch (error) {
    next(error);
  }
});

// POST /api/awareness
router.post('/', async (req, res, next) => {
  try {
    const diseaseName = text(req.body.title || req.body.disease_name, 'Title', 200);
    const preventionTips = text(req.body.description || req.body.content || req.body.prevention_tips, 'Awareness content', 2000);
    const adminId = Number(req.user?.id || req.body.admin_id || 1);
    const link = req.body.link ? req.body.link.trim() : null;

    const result = await query(
      `INSERT INTO Disease_awareness_prevention (disease_name, prevention_tips, admin_id, publish_date, link)
       VALUES (?, ?, ?, CURDATE(), ?)`,
      [diseaseName, preventionTips, adminId, link]
    );

    const article = {
      id: result.insertId,
      disease_id: result.insertId,
      title: diseaseName,
      description: preventionTips,
      admin_id: adminId,
      link
    };

    res.status(201).json({ article, message: 'Article published.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;