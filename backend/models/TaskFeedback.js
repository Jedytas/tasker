const mongoose = require("mongoose");

const TaskFeedbackSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  task: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Task",
    required: true,
    unique: true,
    index: true,
  },
  titleSnapshot: {
    type: String,
    required: true,
  },
  descriptionSnapshot: {
    type: String,
    default: "",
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
  createdAtSnapshot: {
    type: Date,
    default: null,
  },
  completedAtSnapshot: {
    type: Date,
    default: null,
  },
  deadlineSnapshot: {
    type: Date,
    default: null,
  },
  estimatedTimeSnapshot: {
    type: Number,
    default: null,
  },
  actualTime: {
    type: Number,
    required: true,
  },
}, { timestamps: true });

module.exports = mongoose.model("TaskFeedback", TaskFeedbackSchema);
