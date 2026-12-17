/**
 * Generates the next sequential business identifier (e.g. REQ00501) based on
 * the highest numeric suffix currently stored in the target Mongoose model.
 */
const generateNextId = async (Model, field, prefix, padLength = 5) => {
  const regex = new RegExp(`^${prefix}(\\d+)$`);
  const latest = await Model.find({ [field]: regex })
    .select(field)
    .sort({ [field]: -1 })
    .limit(50)
    .lean();

  let maxNum = 0;
  for (const doc of latest) {
    const match = String(doc[field] || '').match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
};

module.exports = { generateNextId };
