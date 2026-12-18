const mongoose = require('mongoose');
const toJSON = require('./plugins/toJSON');

// A recorded payment: `from` paid `to` an amount (integer paise) to settle debts.
const settlementSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
    note: { type: String, trim: true, maxlength: 100, default: '' },
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

settlementSchema.plugin(toJSON);
settlementSchema.index({ group: 1, date: -1 });

module.exports = mongoose.model('Settlement', settlementSchema);
