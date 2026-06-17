const express = require("express");
const axios = require("axios");
const authMiddleware = require("../middleware/authMiddleware");
const Task = require("../models/Task");
const TaskFeedback = require("../models/TaskFeedback");

const router = express.Router();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";


async function triggerPersonalizationRefresh(userId) {
  if (!userId) return;

  try {
    let feedbackRows = await TaskFeedback.find({
      user: userId,
      actualTime: { $gt: 0 },
    }).sort({ completedAtSnapshot: -1, updatedAt: -1 });

    if (!feedbackRows.length) {
      const completedTasks = await Task.find({
        user: userId,
        done: true,
        actualTime: { $ne: null, $gt: 0 },
      }).select("category priority actualTime timeSpent date completedDate deadline title description estimatedTime");

      if (completedTasks.length) {
        await Promise.all(completedTasks.map((task) => upsertTaskFeedbackFromTask(task)));
        feedbackRows = await TaskFeedback.find({
          user: userId,
          actualTime: { $gt: 0 },
        }).sort({ completedAtSnapshot: -1, updatedAt: -1 });
      }
    }

    if (!feedbackRows.length) return;

    const payload = feedbackRows.map((row) => {
      const createdAt = row.createdAtSnapshot ? new Date(row.createdAtSnapshot) : null;
      const deadlineAt = row.deadlineSnapshot ? new Date(row.deadlineSnapshot) : null;
      const completedAt = row.completedAtSnapshot ? new Date(row.completedAtSnapshot) : null;

      let daysUntilDeadline = 0;
      if (deadlineAt && createdAt) {
        daysUntilDeadline = Math.max(0, Math.ceil((deadlineAt - createdAt) / (1000 * 60 * 60 * 24)));
      }

      const daySource = completedAt || createdAt || new Date();

      return {
        category: row.category || "other",
        priority: row.priority || "medium",
        title: row.titleSnapshot || "",
        description: row.descriptionSnapshot || "",
        has_deadline: !!row.deadlineSnapshot,
        days_until_deadline: daysUntilDeadline,
        day_of_week: daySource.getDay(),
        hour_of_day: daySource.getHours(),
        actualTime: row.actualTime,
      };
    });

    await axios.post(`${ML_SERVICE_URL}/train-personal/${userId}`, payload, {
      timeout: 30000,
    });
  } catch (error) {
    console.warn("Personalization refresh failed:", error.message);
  }
}

async function upsertTaskFeedbackFromTask(task) {
  if (!task || !task.user || typeof task.actualTime !== 'number' || task.actualTime <= 0) {
    return null;
  }

  const update = {
    user: task.user,
    task: task._id,
    titleSnapshot: task.title || '',
    descriptionSnapshot: task.description || '',
    category: task.category || 'other',
    priority: task.priority || 'medium',
    createdAtSnapshot: task.date || null,
    completedAtSnapshot: task.completedDate || null,
    deadlineSnapshot: task.deadline || null,
    estimatedTimeSnapshot: typeof task.estimatedTime === 'number' ? task.estimatedTime : null,
    actualTime: task.actualTime,
  };

  return TaskFeedback.findOneAndUpdate(
    { task: task._id },
    update,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

router.post("/add", authMiddleware, async (req, res) => {
  const { title, deadline, description, category, priority } = req.body;

  try {
    let estimatedTime = null;
    let estimateMeta = {
      estimatedLowerBound: null,
      estimatedUpperBound: null,
      estimateConfidence: null,
      estimateConfidenceLabel: null,
      estimateOutOfDistribution: false,
      estimateWarnings: [],
      estimateModelVersion: null,
    };

    try {
      const mlResponse = await axios.post(`${ML_SERVICE_URL}/predict`, {
        user_id: req.user.id,
        category: category || 'other',
        priority: priority || 'medium',
        title: title || '',
        description: description || '',
        title_length: title ? title.length : 0,
        description_length: description ? description.length : 0,
        has_deadline: !!deadline,
        days_until_deadline: deadline
          ? Math.max(0, Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24)))
          : 0,
        day_of_week: new Date().getDay(),
        hour_of_day: new Date().getHours(),
      });
      estimatedTime = mlResponse.data.estimated_minutes || null;
      estimateMeta = {
        estimatedLowerBound: mlResponse.data.lower_bound_minutes ?? null,
        estimatedUpperBound: mlResponse.data.upper_bound_minutes ?? null,
        estimateConfidence: mlResponse.data.confidence_score ?? mlResponse.data.confidence ?? null,
        estimateConfidenceLabel: mlResponse.data.confidence_label ?? null,
        estimateOutOfDistribution: !!mlResponse.data.out_of_distribution,
        estimateWarnings: Array.isArray(mlResponse.data.warnings) ? mlResponse.data.warnings : [],
        estimateModelVersion: mlResponse.data.model_version ?? null,
      };
    } catch (mlError) {
      console.warn("ML service unavailable, proceeding without estimate:", mlError.message);
    }

    const newTask = new Task({
      user: req.user.id,
      title,
      description: description || '',
      category: category || 'other',
      priority: priority || 'medium',
      deadline: deadline || null,
      estimatedTime,
      ...estimateMeta,
    });

    const task = await newTask.save();
    res.status(201).json(task);
  } catch (error) {
    console.error("Add Task Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});


router.get("/list", authMiddleware, async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user.id }).sort({ date: -1 });
    res.json(tasks);
  } catch (error) {
    console.error("List Tasks Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});


router.patch("/done/:id", authMiddleware, async (req, res) => {
  try {
    const { done, actualTime } = req.body;

    if (done === undefined) {
      return res.status(400).json({ message: "Missing 'done' field in request body" });
    }

    if (typeof done !== "boolean") {
      return res.status(400).json({ message: "'done must be a boolean (true or false)" });
    }

    if (done && (typeof actualTime !== "number" || actualTime <= 0)) {
      return res.status(400).json({ message: "actualTime is required and must be greater than 0 when completing a task" });
    }

    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });

    task.done = done;

    if (done) {
      task.completedDate = new Date();
      task.actualTime = actualTime;
      task.timeSpent = actualTime;
      task.startedAt = null;
    } else {
      task.completedDate = null;
      task.actualTime = null;
    }

    await task.save();

    if (done && typeof task.actualTime === "number" && task.actualTime > 0) {
      await upsertTaskFeedbackFromTask(task);
      void triggerPersonalizationRefresh(req.user.id);
    }

    res.json({ message: `Task marked as ${done ? "done" : "not done"}`, task });
  } catch (error) {
    console.error("Update Task Status Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});


router.patch("/update/:id", authMiddleware, async (req, res) => {
  try {
    const { title, description, category, priority, deadline } = req.body;

    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });

    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (category) task.category = category;
    if (priority) task.priority = priority;
    if (deadline !== undefined) task.deadline = deadline;

    await task.save();

    res.json({ message: "Task updated successfully", task });
  } catch (error) {
    console.error("Update Task Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});


router.delete("/delete/:id", authMiddleware, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });

    await task.deleteOne();
    res.json({ message: "Task deleted" });
  } catch (error) {
    console.error("Delete Task Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.get("/stats", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const totalTasks = await Task.countDocuments({ user: userId });
    const doneTasks = await Task.countDocuments({ user: userId, done: true });
    const pendingTasks = await Task.countDocuments({ user: userId, done: false });

    res.json({
      total: totalTasks,
      done: doneTasks,
      pending: pendingTasks,
    });
  } catch (error) {
    console.error("Task Statistics Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.patch("/start-timer/:id", authMiddleware, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });
    if (task.done) return res.status(400).json({ message: "Cannot start timer on completed task" });

    task.startedAt = new Date();
    await task.save();
    res.json({ message: "Timer started", task });
  } catch (error) {
    console.error("Start Timer Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.patch("/stop-timer/:id", authMiddleware, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });
    if (!task.startedAt) return res.status(400).json({ message: "Timer is not running" });

    const diffMs = Date.now() - new Date(task.startedAt).getTime();
    const diffMinutes = Math.round(diffMs / 60000);
    task.timeSpent += diffMinutes;
    task.startedAt = null;
    await task.save();
    res.json({ message: "Timer stopped", elapsedMinutes: diffMinutes, task });
  } catch (error) {
    console.error("Stop Timer Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.patch("/set-actual-time/:id", authMiddleware, async (req, res) => {
  try {
    const { actualTime } = req.body;
    if (typeof actualTime !== "number" || actualTime < 0) {
      return res.status(400).json({ message: "actualTime must be a non-negative number (minutes)" });
    }

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.user.toString() !== req.user.id)
      return res.status(401).json({ message: "Not authorized" });

    task.actualTime = actualTime;
    task.timeSpent = actualTime;
    await task.save();

    if (task.done && actualTime > 0) {
      await upsertTaskFeedbackFromTask(task);
      void triggerPersonalizationRefresh(req.user.id);
    }

    res.json({ message: "Actual time set", task });
  } catch (error) {
    console.error("Set Actual Time Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.post("/predict", authMiddleware, async (req, res) => {
  try {
    const { category, priority, title, description, deadline } = req.body;

    const payload = {
      user_id: req.user.id,
      category: category || 'other',
      priority: priority || 'medium',
      title: title || '',
      description: description || '',
      title_length: title ? title.length : 0,
      description_length: description ? description.length : 0,
      has_deadline: !!deadline,
      days_until_deadline: deadline
        ? Math.max(0, Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24)))
        : 0,
      day_of_week: new Date().getDay(),
      hour_of_day: new Date().getHours(),
    };

    const mlResponse = await axios.post(`${ML_SERVICE_URL}/predict`, payload);
    res.json(mlResponse.data);
  } catch (error) {
    console.error("Predict Error:", error.message);
    res.status(502).json({ message: "ML service unavailable", error: error.message });
  }
});

router.get("/history", authMiddleware, async (req, res) => {
  try {
    const completedTasks = await Task.find({
      user: req.user.id,
      done: true,
      actualTime: { $ne: null, $gt: 0 },
    }).select("category priority actualTime estimatedTime timeSpent date completedDate deadline title description");

    res.json(completedTasks);
  } catch (error) {
    console.error("History Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.get("/smart-plan", authMiddleware, async (req, res) => {
  try {
    const pendingTasks = await Task.find({ user: req.user.id, done: false });

    const now = new Date();
    const scored = pendingTasks.map((task) => {
      let score = 0;

      const priorityWeights = { high: 30, medium: 15, low: 5 };
      score += priorityWeights[task.priority] || 15;

      if (task.deadline) {
        const daysLeft = Math.max(0, (new Date(task.deadline) - now) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 0) score += 50;
        else if (daysLeft <= 1) score += 40;
        else if (daysLeft <= 3) score += 25;
        else if (daysLeft <= 7) score += 10;
      }

      const estimatedMinutes = task.estimatedTime || 60;
      if (estimatedMinutes <= 15) score += 10;
      else if (estimatedMinutes <= 30) score += 7;
      else if (estimatedMinutes <= 60) score += 4;

      if (task.startedAt) score += 5;

      return { task, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const result = scored.map((item) => ({
      ...item.task.toObject(),
      smartScore: item.score,
    }));

    res.json(result);
  } catch (error) {
    console.error("Smart Plan Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.get("/prediction-accuracy", authMiddleware, async (req, res) => {
  try {
    const tasksWithBoth = await Task.find({
      user: req.user.id,
      done: true,
      actualTime: { $ne: null, $gt: 0 },
      estimatedTime: { $ne: null, $gt: 0 },
    });

    if (tasksWithBoth.length === 0) {
      return res.json({
        count: 0,
        mape: null,
        mae: null,
        within_range_pct: null,
        avg_confidence_pct: null,
        ood_pct: null,
        with_bounds_count: 0,
        with_confidence_count: 0,
        ood_count: 0,
        confidence_breakdown: { low: 0, medium: 0, high: 0 },
      });
    }

    let sumAbsPctError = 0;
    let sumAbsError = 0;
    let withinRangeCount = 0;
    let withBoundsCount = 0;
    let confidenceSum = 0;
    let withConfidenceCount = 0;
    let oodCount = 0;
    const confidenceBreakdown = { low: 0, medium: 0, high: 0 };

    tasksWithBoth.forEach((t) => {
      const err = Math.abs(t.actualTime - t.estimatedTime);
      sumAbsError += err;
      sumAbsPctError += (err / t.actualTime) * 100;

      if (typeof t.estimatedLowerBound === "number" && typeof t.estimatedUpperBound === "number") {
        withBoundsCount += 1;
        if (t.actualTime >= t.estimatedLowerBound && t.actualTime <= t.estimatedUpperBound) {
          withinRangeCount += 1;
        }
      }

      if (typeof t.estimateConfidence === "number" && Number.isFinite(t.estimateConfidence)) {
        withConfidenceCount += 1;
        confidenceSum += t.estimateConfidence;
      }

      if (t.estimateConfidenceLabel && confidenceBreakdown[t.estimateConfidenceLabel] !== undefined) {
        confidenceBreakdown[t.estimateConfidenceLabel] += 1;
      }

      if (t.estimateOutOfDistribution) {
        oodCount += 1;
      }
    });

    const withinRangePct = withBoundsCount > 0
      ? Math.round((withinRangeCount / withBoundsCount) * 100)
      : null;
    const avgConfidencePct = withConfidenceCount > 0
      ? Math.round((confidenceSum / withConfidenceCount) * 100)
      : null;
    const oodPct = tasksWithBoth.length > 0
      ? Math.round((oodCount / tasksWithBoth.length) * 100)
      : null;

    res.json({
      count: tasksWithBoth.length,
      mape: Math.round(sumAbsPctError / tasksWithBoth.length),
      mae: Math.round(sumAbsError / tasksWithBoth.length),
      within_range_pct: withinRangePct,
      avg_confidence_pct: avgConfidencePct,
      ood_pct: oodPct,
      with_bounds_count: withBoundsCount,
      with_confidence_count: withConfidenceCount,
      ood_count: oodCount,
      confidence_breakdown: confidenceBreakdown,
    });
  } catch (error) {
    console.error("Prediction Accuracy Error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
