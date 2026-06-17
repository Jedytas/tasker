const mongoose = require("mongoose");

const TaskSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: false,
  },
  category: {
    type: String,
    enum: ['work', 'study', 'personal', 'shopping', 'other'],
    default: 'other',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  done: {
    type: Boolean,
    default: false,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  deadline: {
    type: Date,
    required: false,
  },
  completedDate: {
    type: Date,
    required: false,
  },
  estimatedTime: {
    type: Number,
    required: false,
    default: null,
  },
  estimatedLowerBound: {
    type: Number,
    required: false,
    default: null,
  },
  estimatedUpperBound: {
    type: Number,
    required: false,
    default: null,
  },
  estimateConfidence: {
    type: Number,
    required: false,
    default: null,
  },
  estimateConfidenceLabel: {
    type: String,
    enum: ['low', 'medium', 'high', null],
    required: false,
    default: null,
  },
  estimateOutOfDistribution: {
    type: Boolean,
    required: false,
    default: false,
  },
  estimateWarnings: {
    type: [String],
    required: false,
    default: [],
  },
  estimateModelVersion: {
    type: String,
    required: false,
    default: null,
  },
  actualTime: {
    type: Number,
    required: false,
    default: null,
  },
  startedAt: {
    type: Date,
    required: false,
    default: null,
  },
  timeSpent: {
    type: Number,
    required: false,
    default: 0,
  },
});

module.exports = mongoose.model("Task", TaskSchema);
