import { Schema, model } from 'mongoose';

/** The pretend gateway's own records, stored so refunds still work after a restart. */
const simulatedPaymentSchema = new Schema({
  paymentId: { type: String, required: true, unique: true },
  // One payment per order, so paying twice at once can't charge twice.
  orderId: { type: String, required: true, unique: true },
  status: { type: String, enum: ['captured'], required: true, default: 'captured' },
  // Paise.
  amount: { type: Number, required: true },
  amountRefunded: { type: Number, required: true, default: 0 },
});

export const SimulatedPayment = model('SimulatedPayment', simulatedPaymentSchema);
