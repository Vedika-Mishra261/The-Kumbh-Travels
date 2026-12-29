import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listOperatorsAdmin,
  getOperatorByIdAdmin,
  createOperator,
  updateOperator,
  deleteOperator,
} from '../services/operator.service.js';

export const listOperators = asyncHandler(async (req, res) => {
  const data = await listOperatorsAdmin(req.validated?.query || req.query);
  res.json({ success: true, data });
});

export const getOperator = asyncHandler(async (req, res) => {
  const operator = await getOperatorByIdAdmin(req.params.id);
  res.json({ success: true, data: { operator } });
});

export const createOperatorHandler = asyncHandler(async (req, res) => {
  const operator = await createOperator(req.validated.body);
  res.status(201).json({ success: true, data: { operator } });
});

export const updateOperatorHandler = asyncHandler(async (req, res) => {
  const operator = await updateOperator(req.params.id, req.validated.body);
  res.json({ success: true, data: { operator } });
});

export const deleteOperatorHandler = asyncHandler(async (req, res) => {
  const result = await deleteOperator(req.params.id);
  res.json({ success: true, message: 'Operator deleted', data: result });
});
