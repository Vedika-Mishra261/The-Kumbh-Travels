import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listRoutes,
  getRouteById,
  getRouteLocations,
  createRoute,
  updateRoute,
  deleteRoute,
} from '../services/route.service.js';

export const listRoutesPublic = asyncHandler(async (req, res) => {
  const data = await listRoutes(req.validated?.query || req.query, { admin: false });
  res.json({ success: true, data });
});

export const listRoutesAdmin = asyncHandler(async (req, res) => {
  const data = await listRoutes(req.validated?.query || req.query, { admin: true });
  res.json({ success: true, data });
});

export const getRoute = asyncHandler(async (req, res) => {
  const route = await getRouteById(req.params.id, { admin: req.user?.role === 'admin' });
  res.json({ success: true, data: { route } });
});

export const getLocations = asyncHandler(async (req, res) => {
  const data = await getRouteLocations();
  res.json({ success: true, data });
});

export const createRouteHandler = asyncHandler(async (req, res) => {
  const route = await createRoute(req.validated.body);
  res.status(201).json({ success: true, data: { route } });
});

export const updateRouteHandler = asyncHandler(async (req, res) => {
  const route = await updateRoute(req.params.id, req.validated.body);
  res.json({ success: true, data: { route } });
});

export const deleteRouteHandler = asyncHandler(async (req, res) => {
  const result = await deleteRoute(req.params.id);
  res.json({ success: true, message: 'Route deleted', data: result });
});
