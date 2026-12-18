const mongoose = require('mongoose');
const toJSON = require('./plugins/toJSON');

// All money is stored as integer paise to avoid floating-point rounding errors.
const splitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    description: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    splitType: { type: String, enum: ['equal', 'exact'], required: true },
    splits: {
      type: [splitSchema],
      validate: {
        validator(splits) {
          return splits.length > 0 && splits.reduce((sum, s) => sum + s.amount, 0) === this.amount;
        },
        message: 'Splits must be non-empty and add up to the expense amount',
      },
    },
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

expenseSchema.plugin(toJSON);
expenseSchema.index({ group: 1, date: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
