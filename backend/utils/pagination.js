const parsePagination = (query = {}, defaultSortField = 'createdAt', allowedSortFields = []) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const requestedSort = query.sortBy || defaultSortField;
  const sortField =
    allowedSortFields.length === 0 || allowedSortFields.includes(requestedSort)
      ? requestedSort
      : defaultSortField;
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  return {
    page,
    limit,
    skip,
    sort: { [sortField]: sortOrder },
  };
};

const paginatedResponse = (res, data, total, page, limit, extra = {}) => {
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    ...extra,
  });
};

module.exports = {
  parsePagination,
  paginatedResponse,
};
