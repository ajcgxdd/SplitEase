const mongoose = require('mongoose');
const toJSON = require('./plugins/toJSON');

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

groupSchema.plugin(toJSON);
groupSchema.index({ members: 1 });

groupSchema.methods.hasMember = function hasMember(userId) {
  return this.members.some((m) => String(m._id || m) === String(userId));
};

module.exports = mongoose.model('Group', groupSchema);
