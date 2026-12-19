const KnowledgeArticle = require('../models/KnowledgeArticle');

async function listArticles(req, res, next) {
  try {
    const { search = '' } = req.query;
    const filter = {};
    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: rx }, { category: rx }, { tags: rx }, { content: rx }];
    }

    const articles = await KnowledgeArticle.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ articles });
  } catch (err) {
    return next(err);
  }
}

async function createArticle(req, res, next) {
  try {
    const { title, category = 'General', tags = [], content } = req.body;
    if (!title || title.trim().length < 3) {
      return res.status(400).json({ message: 'Article title must be at least 3 characters.' });
    }
    if (!content || content.trim().length < 10) {
      return res.status(400).json({ message: 'Article content must be at least 10 characters.' });
    }

    const parsedTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
      : String(tags)
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

    const article = await KnowledgeArticle.create({
      title: title.trim(),
      category: String(category).trim() || 'General',
      tags: parsedTags,
      content: content.trim(),
      createdBy: req.user._id,
      isDemoData: false,
    });

    return res.status(201).json({ article });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listArticles, createArticle };
