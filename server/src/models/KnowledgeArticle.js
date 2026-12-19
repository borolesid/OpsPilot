const mongoose = require('mongoose');

const knowledgeArticleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Article title is required'],
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'General',
    },
    tags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    content: {
      type: String,
      required: [true, 'Article content is required'],
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

knowledgeArticleSchema.index({ tags: 1 });

module.exports = mongoose.model('KnowledgeArticle', knowledgeArticleSchema);
