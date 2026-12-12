/** Prices are whole rupees; 0 is free. */
export const formatPrice = (rupees = 0) => (rupees > 0 ? `₹${rupees.toLocaleString('en-IN')}` : 'Free');
