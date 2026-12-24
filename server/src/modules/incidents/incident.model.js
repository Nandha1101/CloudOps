import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    }
  },
  { timestamps: true }
);

const activitySchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Incident",
      required: true
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    action: {
      type: String,
      enum: [
        "incident_created",
        "team_assigned",
        "team_reassigned",
        "team_unassigned",
        "responder_assigned",
        "responder_reassigned",
        "responder_unassigned",
        "status_changed",
        "comment_added"
      ],
      required: true
    },
    description: {
      type: String,
      required: true,
      maxlength: 500
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      required: true
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "in_progress", "resolved", "closed"],
      default: "open",
      required: true
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    assignedTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null
    },
    assignedResponder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    comments: {
      type: [commentSchema],
      default: []
    },
    activities: {
      type: [activitySchema],
      default: []
    }
  },
  { timestamps: true }
);

incidentSchema.index({ assignedResponder: 1, updatedAt: -1 });
incidentSchema.index({ status: 1, priority: 1, createdAt: -1 });

const Incident =
  mongoose.models.Incident || mongoose.model("Incident", incidentSchema);

export default Incident;
